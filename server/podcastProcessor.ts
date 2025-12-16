import ffmpeg from "fluent-ffmpeg";
import { promises as fs } from "fs";
import path from "path";
import pLimit from "p-limit";
import type { PodcastProject, PodcastScene, PodcastSpeaker, PodcastStage } from "@shared/schema";
import { podcastStorage } from "./podcastStorage";
import { generatePodcastScript, parseExistingScript } from "./podcastGenerator";
import { getSpeechifyApiKey } from "./settings";
import pRetry from "p-retry";

const TEMP_DIR = "/tmp/podcast-ai";

type ProgressCallback = (stage: PodcastStage, progress: number, message: string) => void;

async function ensureTempDir(): Promise<string> {
  const projectDir = path.join(TEMP_DIR, `project-${Date.now()}`);
  await fs.mkdir(projectDir, { recursive: true });
  return projectDir;
}

async function generateSpeechForScene(
  text: string,
  voiceId: string,
  outputPath: string
): Promise<void> {
  const apiKey = getSpeechifyApiKey();

  if (!apiKey) {
    throw new Error("SPEECHIFY_API_KEY is not configured. Please add your Speechify API key in Settings.");
  }

  const response = await pRetry(
    async () => {
      const res = await fetch("https://api.sws.speechify.com/v1/audio/speech", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          input: text,
          voice_id: voiceId,
          audio_format: "mp3",
          model: "simba-english",
        }),
      });

      if (!res.ok) {
        const error = await res.text();
        if (res.status === 429) {
          throw new Error("Rate limit exceeded");
        }
        throw new Error(`Speechify API error: ${error}`);
      }

      const data = await res.json();
      
      if (data.audio_data) {
        return Buffer.from(data.audio_data, "base64");
      }
      
      throw new Error("No audio data in response");
    },
    {
      retries: 5,
      minTimeout: 2000,
      maxTimeout: 30000,
      factor: 2,
    }
  );

  await fs.writeFile(outputPath, response);
}

async function concatenateAudioFiles(
  audioPaths: string[],
  outputPath: string,
  pauseDuration: number = 0.5
): Promise<void> {
  return new Promise((resolve, reject) => {
    // Create a file list for ffmpeg concat
    const listPath = outputPath.replace(".mp3", "_list.txt");
    
    // Build the list with optional silence between clips
    const listContent = audioPaths.map((p, i) => {
      const escaped = p.replace(/'/g, "'\\''");
      return `file '${escaped}'`;
    }).join("\n");

    fs.writeFile(listPath, listContent)
      .then(() => {
        ffmpeg()
          .input(listPath)
          .inputOptions(["-f", "concat", "-safe", "0"])
          .outputOptions(["-acodec", "libmp3lame", "-q:a", "2"])
          .output(outputPath)
          .on("end", async () => {
            try {
              await fs.unlink(listPath);
            } catch {}
            resolve();
          })
          .on("error", (err) => {
            reject(new Error(`Audio concatenation failed: ${err.message}`));
          })
          .run();
      })
      .catch(reject);
  });
}

export async function processPodcast(
  podcastId: string,
  onProgress?: ProgressCallback
): Promise<void> {
  const podcast = await podcastStorage.getPodcast(podcastId);
  if (!podcast) {
    throw new Error("Podcast not found");
  }

  const tempDir = await ensureTempDir();
  const reportProgress = (stage: PodcastStage, progress: number, message: string) => {
    onProgress?.(stage, progress, message);
    podcastStorage.updatePodcast(podcastId, {
      currentStage: stage,
      stageProgress: progress,
      status: "processing",
    });
  };

  try {
    await podcastStorage.updatePodcast(podcastId, { status: "processing" });

    // Stage 1: Generate or parse script
    reportProgress("generating_script", 0, "Generating podcast script...");
    
    let scenes: PodcastScene[];
    let title = podcast.title;

    if (podcast.inputType === "topic" && podcast.topic) {
      const result = await generatePodcastScript(
        podcast.topic,
        podcast.speakers,
        podcast.conversationStyle
      );
      scenes = result.scenes;
      title = result.unique_title.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());
    } else if (podcast.script) {
      const result = await parseExistingScript(podcast.script, podcast.speakers);
      scenes = result.scenes;
      title = result.unique_title.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());
    } else {
      throw new Error("No topic or script provided");
    }

    await podcastStorage.updatePodcast(podcastId, { scenes, title });
    reportProgress("generating_script", 100, "Script generated successfully");

    // Stage 2: Convert each scene to speech
    reportProgress("converting_speech", 0, "Converting text to speech...");
    
    const speakerVoiceMap = new Map(
      podcast.speakers.map(s => [s.name, s.voiceId])
    );

    const limit = pLimit(2); // Process 2 at a time to avoid rate limits
    const audioPaths: string[] = [];

    const speechTasks = scenes.map((scene, index) => 
      limit(async () => {
        const voiceId = speakerVoiceMap.get(scene.speaker) || "george";
        const audioPath = path.join(tempDir, `scene_${scene.id.padStart(3, "0")}.mp3`);
        
        await generateSpeechForScene(scene.text, voiceId, audioPath);
        
        scenes[index].audioPath = audioPath;
        audioPaths.push(audioPath);
        
        const progress = Math.round(((index + 1) / scenes.length) * 100);
        reportProgress("converting_speech", progress, `Converting scene ${index + 1} of ${scenes.length}...`);
      })
    );

    await Promise.all(speechTasks);
    await podcastStorage.updatePodcast(podcastId, { scenes });
    reportProgress("converting_speech", 100, "All scenes converted to speech");

    // Stage 3: Assemble audio
    reportProgress("assembling_audio", 0, "Assembling podcast audio...");
    
    const sortedPaths = scenes
      .sort((a, b) => parseInt(a.id) - parseInt(b.id))
      .map(s => s.audioPath!)
      .filter(Boolean);

    const outputPath = path.join(tempDir, `${podcastId}_podcast.mp3`);
    await concatenateAudioFiles(sortedPaths, outputPath);
    
    reportProgress("assembling_audio", 100, "Audio assembled successfully");

    // Stage 4: Export
    reportProgress("exporting", 0, "Finalizing podcast...");
    
    // For now, keep it in temp. In production, upload to object storage
    await podcastStorage.updatePodcast(podcastId, {
      audioPath: outputPath,
      status: "completed",
      currentStage: "exporting",
      stageProgress: 100,
    });

    reportProgress("exporting", 100, "Podcast completed!");

  } catch (error) {
    console.error("Podcast processing error:", error);
    await podcastStorage.updatePodcast(podcastId, {
      status: "error",
      errorMessage: error instanceof Error ? error.message : "Unknown error occurred",
    });
    throw error;
  }
}
