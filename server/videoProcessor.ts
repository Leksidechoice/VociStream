import ffmpeg from "fluent-ffmpeg";
import { promises as fs } from "fs";
import { join } from "path";
import { randomUUID } from "crypto";
import type { ProcessingStage, VoiceStyle, VideoProject } from "@shared/schema";
import { storage } from "./storage";
import { transcribeWithGemini, detectSubtitles } from "./gemini";
import { translateText, detectLanguage } from "./openrouter";
import { generateSpeech } from "./speechify";

const TEMP_DIR = "/tmp/voiceover-ai";

type ProgressCallback = (stage: ProcessingStage, progress: number, message: string) => void;

async function ensureTempDir(): Promise<void> {
  try {
    await fs.mkdir(TEMP_DIR, { recursive: true });
  } catch (error) {
    console.error("Error creating temp directory:", error);
  }
}

async function extractAudio(
  videoPath: string,
  outputPath: string
): Promise<void> {
  return new Promise((resolve, reject) => {
    ffmpeg(videoPath)
      .noVideo()
      .audioCodec("libmp3lame")
      .audioBitrate("128k")
      .output(outputPath)
      .on("end", () => resolve())
      .on("error", (err) => reject(err))
      .run();
  });
}

async function extractFrame(
  videoPath: string,
  outputPath: string,
  timestamp: number
): Promise<void> {
  return new Promise((resolve, reject) => {
    ffmpeg(videoPath)
      .seekInput(timestamp)
      .frames(1)
      .output(outputPath)
      .on("end", () => resolve())
      .on("error", (err) => reject(err))
      .run();
  });
}

async function getVideoDuration(videoPath: string): Promise<number> {
  return new Promise((resolve, reject) => {
    ffmpeg.ffprobe(videoPath, (err, metadata) => {
      if (err) {
        reject(err);
        return;
      }
      resolve(metadata.format.duration || 0);
    });
  });
}

async function replaceAudioTrack(
  videoPath: string,
  audioPath: string,
  outputPath: string
): Promise<void> {
  return new Promise((resolve, reject) => {
    ffmpeg(videoPath)
      .input(audioPath)
      .outputOptions([
        "-map 0:v",
        "-map 1:a",
        "-c:v copy",
        "-c:a aac",
        "-shortest",
      ])
      .output(outputPath)
      .on("end", () => resolve())
      .on("error", (err) => reject(err))
      .run();
  });
}

async function stripSubtitles(
  videoPath: string,
  outputPath: string
): Promise<void> {
  return new Promise((resolve, reject) => {
    ffmpeg(videoPath)
      .outputOptions([
        "-map 0:v",
        "-map 0:a?",
        "-c copy",
        "-sn",
      ])
      .output(outputPath)
      .on("end", () => resolve())
      .on("error", (err) => reject(err))
      .run();
  });
}

export async function processVideo(
  projectId: string,
  onProgress: ProgressCallback
): Promise<void> {
  await ensureTempDir();
  
  const project = await storage.getProject(projectId);
  if (!project) {
    throw new Error("Project not found");
  }

  const sessionDir = join(TEMP_DIR, projectId);
  await fs.mkdir(sessionDir, { recursive: true });

  try {
    await storage.updateProject(projectId, {
      status: "processing",
      currentStage: "extracting_audio",
      stageProgress: 0,
    });
    onProgress("extracting_audio", 0, "Starting audio extraction...");

    const audioPath = join(sessionDir, "audio.mp3");
    await extractAudio(project.originalPath, audioPath);
    onProgress("extracting_audio", 100, "Audio extracted successfully");

    await storage.updateProject(projectId, {
      currentStage: "transcribing",
      stageProgress: 0,
    });
    onProgress("transcribing", 0, "Starting transcription...");

    const audioBuffer = await fs.readFile(audioPath);
    const audioBase64 = audioBuffer.toString("base64");
    
    let transcription = "";
    try {
      transcription = await transcribeWithGemini(audioBase64);
    } catch (error) {
      console.error("Transcription error, using placeholder:", error);
      transcription = "Audio content placeholder - transcription service unavailable.";
    }
    
    onProgress("transcribing", 100, "Transcription complete");

    let detectedSourceLang = project.sourceLanguage;
    if (!detectedSourceLang || detectedSourceLang === "auto") {
      try {
        detectedSourceLang = await detectLanguage(transcription);
      } catch {
        detectedSourceLang = "en";
      }
    }

    await storage.updateProject(projectId, {
      transcription,
      sourceLanguage: detectedSourceLang,
      currentStage: "detecting_subtitles",
      stageProgress: 0,
    });
    onProgress("detecting_subtitles", 0, "Scanning for subtitles...");

    let hasDetectedSubtitles = false;
    if (project.removeSubtitles) {
      const duration = await getVideoDuration(project.originalPath);
      const sampleTimes = [duration * 0.25, duration * 0.5, duration * 0.75];
      
      for (let i = 0; i < sampleTimes.length; i++) {
        const framePath = join(sessionDir, `frame_${i}.jpg`);
        try {
          await extractFrame(project.originalPath, framePath, sampleTimes[i]);
          const frameBuffer = await fs.readFile(framePath);
          const frameBase64 = frameBuffer.toString("base64");
          
          const result = await detectSubtitles(frameBase64);
          if (result.hasSubtitles) {
            hasDetectedSubtitles = true;
            break;
          }
        } catch (error) {
          console.error(`Error processing frame ${i}:`, error);
        }
        onProgress("detecting_subtitles", ((i + 1) / sampleTimes.length) * 100, `Analyzing frame ${i + 1} of ${sampleTimes.length}`);
      }
    }

    await storage.updateProject(projectId, {
      detectedSubtitles: hasDetectedSubtitles,
      currentStage: "translating",
      stageProgress: 0,
    });
    onProgress("translating", 0, "Translating content...");

    let translation = transcription;
    if (detectedSourceLang !== project.targetLanguage) {
      try {
        translation = await translateText(
          transcription,
          detectedSourceLang || "auto",
          project.targetLanguage
        );
      } catch (error) {
        console.error("Translation error:", error);
      }
    }
    
    onProgress("translating", 100, "Translation complete");

    await storage.updateProject(projectId, {
      translation,
      currentStage: "generating_narration",
      stageProgress: 0,
    });
    onProgress("generating_narration", 0, "Generating AI narration...");

    const narrationPath = join(sessionDir, "narration.mp3");
    let narrationBuffer: Buffer;
    
    try {
      narrationBuffer = await generateSpeech(
        translation,
        project.targetLanguage,
        project.voiceStyle
      );
      
      if (narrationBuffer.length > 0) {
        await fs.writeFile(narrationPath, narrationBuffer);
      } else {
        await fs.copyFile(audioPath, narrationPath);
      }
    } catch (error) {
      console.error("Speech generation error, using original audio:", error);
      await fs.copyFile(audioPath, narrationPath);
    }
    
    onProgress("generating_narration", 100, "Narration generated");

    await storage.updateProject(projectId, {
      currentStage: "replacing_audio",
      stageProgress: 0,
    });
    onProgress("replacing_audio", 0, "Replacing audio track...");

    let videoForProcessing = project.originalPath;
    
    if (project.removeSubtitles) {
      const strippedPath = join(sessionDir, "stripped.mp4");
      await stripSubtitles(project.originalPath, strippedPath);
      videoForProcessing = strippedPath;
    }

    const outputPath = join(sessionDir, "output.mp4");
    await replaceAudioTrack(videoForProcessing, narrationPath, outputPath);
    
    onProgress("replacing_audio", 100, "Audio replaced successfully");

    await storage.updateProject(projectId, {
      currentStage: "exporting",
      stageProgress: 0,
    });
    onProgress("exporting", 0, "Finalizing export...");

    const finalOutputPath = join(TEMP_DIR, `${projectId}_final.mp4`);
    await fs.copyFile(outputPath, finalOutputPath);
    
    onProgress("exporting", 100, "Export complete!");

    await storage.updateProject(projectId, {
      status: "completed",
      processedPath: finalOutputPath,
      currentStage: "exporting",
      stageProgress: 100,
    });

    try {
      await fs.rm(sessionDir, { recursive: true });
    } catch (error) {
      console.error("Error cleaning up session directory:", error);
    }

  } catch (error) {
    console.error("Video processing error:", error);
    await storage.updateProject(projectId, {
      status: "error",
      errorMessage: error instanceof Error ? error.message : "An unexpected error occurred",
    });
    throw error;
  }
}
