import type { Express } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import multer from "multer";
import { promises as fs } from "fs";
import { join } from "path";
import { randomUUID } from "crypto";
import { storage } from "./storage";
import { processVideo } from "./videoProcessor";
import { createProjectSchema, createPodcastSchema, type ProcessingStage, type VoiceStyle, type ProcessingProgress, type PodcastStage } from "@shared/schema";
import { getMaskedSettings, updateSettings, type AppSettings, getSpeechifyApiKey, getCustomVoices, addCustomVoice, removeCustomVoice } from "./settings";
import { podcastStorage } from "./podcastStorage";
import { processPodcast } from "./podcastProcessor";

const UPLOAD_DIR = "/tmp/voiceover-ai/uploads";

const upload = multer({
  storage: multer.diskStorage({
    destination: async (req, file, cb) => {
      try {
        await fs.mkdir(UPLOAD_DIR, { recursive: true });
        cb(null, UPLOAD_DIR);
      } catch (error) {
        cb(error as Error, UPLOAD_DIR);
      }
    },
    filename: (req, file, cb) => {
      const uniqueName = `${randomUUID()}-${file.originalname}`;
      cb(null, uniqueName);
    },
  }),
  limits: {
    fileSize: 500 * 1024 * 1024, // 500MB
  },
  fileFilter: (req, file, cb) => {
    const allowedMimes = ["video/mp4", "video/quicktime", "video/x-msvideo", "video/avi"];
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Invalid file type. Only MP4, MOV, and AVI are allowed."));
    }
  },
});

const progressClients = new Map<string, Set<WebSocket>>();
const podcastProgressClients = new Map<string, Set<WebSocket>>();

function broadcastProgress(projectId: string, progress: ProcessingProgress) {
  const clients = progressClients.get(projectId);
  if (clients) {
    const message = JSON.stringify(progress);
    clients.forEach((ws) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(message);
      }
    });
  }
}

interface PodcastProgress {
  podcastId: string;
  stage: PodcastStage;
  progress: number;
  message: string;
}

function broadcastPodcastProgress(podcastId: string, progress: PodcastProgress) {
  const clients = podcastProgressClients.get(podcastId);
  if (clients) {
    const message = JSON.stringify(progress);
    clients.forEach((ws) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(message);
      }
    });
  }
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  const wss = new WebSocketServer({ noServer: true });
  
  httpServer.on("upgrade", (request, socket, head) => {
    const pathname = request.url;
    if (pathname && (pathname.startsWith("/ws/progress/") || pathname.startsWith("/ws/podcast/"))) {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit("connection", ws, request);
      });
    } else {
      socket.destroy();
    }
  });

  wss.on("connection", (ws, req) => {
    const videoMatch = req.url?.match(/\/ws\/progress\/(.+)/);
    const podcastMatch = req.url?.match(/\/ws\/podcast\/(.+)/);
    
    if (videoMatch) {
      const projectId = videoMatch[1];
      if (!progressClients.has(projectId)) {
        progressClients.set(projectId, new Set());
      }
      progressClients.get(projectId)!.add(ws);

      ws.on("close", () => {
        const clients = progressClients.get(projectId);
        if (clients) {
          clients.delete(ws);
          if (clients.size === 0) {
            progressClients.delete(projectId);
          }
        }
      });
    } else if (podcastMatch) {
      const podcastId = podcastMatch[1];
      if (!podcastProgressClients.has(podcastId)) {
        podcastProgressClients.set(podcastId, new Set());
      }
      podcastProgressClients.get(podcastId)!.add(ws);

      ws.on("close", () => {
        const clients = podcastProgressClients.get(podcastId);
        if (clients) {
          clients.delete(ws);
          if (clients.size === 0) {
            podcastProgressClients.delete(podcastId);
          }
        }
      });
    } else {
      ws.close();
    }
  });

  app.post("/api/projects", upload.single("video"), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: "No video file uploaded" });
      }

      const { targetLanguage, voiceStyle, removeSubtitles, sourceLanguage } = req.body;

      if (!targetLanguage) {
        return res.status(400).json({ message: "Target language is required" });
      }

      const project = await storage.createProject({
        filename: req.file.originalname,
        originalPath: req.file.path,
        duration: 0,
        fileSize: req.file.size,
        sourceLanguage: sourceLanguage === "auto" ? undefined : sourceLanguage,
        targetLanguage,
        voiceStyle: (voiceStyle as VoiceStyle) || "neutral",
        removeSubtitles: removeSubtitles === "true",
        status: "processing",
        currentStage: "uploading",
        stageProgress: 100,
      });

      broadcastProgress(project.id, {
        projectId: project.id,
        stage: "uploading",
        progress: 100,
        message: "Video uploaded successfully",
      });

      processVideo(project.id, (stage, progress, message) => {
        broadcastProgress(project.id, {
          projectId: project.id,
          stage,
          progress,
          message,
        });
      }).catch((error) => {
        console.error("Background processing error:", error);
        broadcastProgress(project.id, {
          projectId: project.id,
          stage: "extracting_audio",
          progress: 0,
          message: `Error: ${error instanceof Error ? error.message : "Processing failed"}`,
        });
      });

      res.json(project);
    } catch (error) {
      console.error("Error creating project:", error);
      res.status(500).json({ message: "Failed to create project" });
    }
  });

  app.get("/api/projects/:id", async (req, res) => {
    try {
      const project = await storage.getProject(req.params.id);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      res.json(project);
    } catch (error) {
      console.error("Error fetching project:", error);
      res.status(500).json({ message: "Failed to fetch project" });
    }
  });

  app.get("/api/projects/:id/preview", async (req, res) => {
    try {
      const project = await storage.getProject(req.params.id);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }

      const videoPath = project.processedPath || project.originalPath;
      
      try {
        await fs.access(videoPath);
      } catch {
        return res.status(404).json({ message: "Video file not found" });
      }

      const stat = await fs.stat(videoPath);
      const fileSize = stat.size;
      const range = req.headers.range;

      if (range) {
        const parts = range.replace(/bytes=/, "").split("-");
        const start = parseInt(parts[0], 10);
        const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
        const chunksize = end - start + 1;
        
        const fileHandle = await fs.open(videoPath, "r");
        const stream = fileHandle.createReadStream({ start, end });
        
        res.writeHead(206, {
          "Content-Range": `bytes ${start}-${end}/${fileSize}`,
          "Accept-Ranges": "bytes",
          "Content-Length": chunksize,
          "Content-Type": "video/mp4",
        });
        
        stream.pipe(res);
        stream.on("close", () => fileHandle.close());
      } else {
        res.writeHead(200, {
          "Content-Length": fileSize,
          "Content-Type": "video/mp4",
        });
        
        const fileHandle = await fs.open(videoPath, "r");
        const stream = fileHandle.createReadStream();
        stream.pipe(res);
        stream.on("close", () => fileHandle.close());
      }
    } catch (error) {
      console.error("Error serving video preview:", error);
      res.status(500).json({ message: "Failed to serve video" });
    }
  });

  app.get("/api/projects/:id/download", async (req, res) => {
    try {
      const project = await storage.getProject(req.params.id);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }

      if (!project.processedPath) {
        return res.status(400).json({ message: "Video not yet processed" });
      }

      try {
        await fs.access(project.processedPath);
      } catch {
        return res.status(404).json({ message: "Processed video file not found" });
      }

      const filename = `translated_${project.filename}`;
      res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
      res.setHeader("Content-Type", "video/mp4");

      const fileHandle = await fs.open(project.processedPath, "r");
      const stream = fileHandle.createReadStream();
      stream.pipe(res);
      stream.on("close", () => fileHandle.close());
    } catch (error) {
      console.error("Error downloading video:", error);
      res.status(500).json({ message: "Failed to download video" });
    }
  });

  app.get("/api/projects", async (req, res) => {
    try {
      const projects = await storage.getAllProjects();
      res.json(projects);
    } catch (error) {
      console.error("Error fetching projects:", error);
      res.status(500).json({ message: "Failed to fetch projects" });
    }
  });

  app.delete("/api/projects/:id", async (req, res) => {
    try {
      const project = await storage.getProject(req.params.id);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }

      try {
        if (project.originalPath) {
          await fs.unlink(project.originalPath).catch(() => {});
        }
        if (project.processedPath) {
          await fs.unlink(project.processedPath).catch(() => {});
        }
      } catch (error) {
        console.error("Error deleting files:", error);
      }

      await storage.deleteProject(req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting project:", error);
      res.status(500).json({ message: "Failed to delete project" });
    }
  });

  app.get("/api/settings", (req, res) => {
    try {
      const settings = getMaskedSettings();
      res.json(settings);
    } catch (error) {
      console.error("Error fetching settings:", error);
      res.status(500).json({ message: "Failed to fetch settings" });
    }
  });

  app.put("/api/settings", (req, res) => {
    try {
      const updates: Partial<AppSettings> = {};
      
      if (req.body.openrouterApiKey !== undefined) {
        updates.openrouterApiKey = req.body.openrouterApiKey || undefined;
      }
      if (req.body.speechifyApiKey !== undefined) {
        updates.speechifyApiKey = req.body.speechifyApiKey || undefined;
      }
      if (req.body.translationProvider !== undefined) {
        if (!["openrouter", "qwen"].includes(req.body.translationProvider)) {
          return res.status(400).json({ message: "Invalid translation provider" });
        }
        updates.translationProvider = req.body.translationProvider;
      }
      if (req.body.qwenBaseUrl !== undefined) {
        updates.qwenBaseUrl = req.body.qwenBaseUrl || undefined;
      }
      if (req.body.qwenModel !== undefined) {
        updates.qwenModel = req.body.qwenModel || undefined;
      }
      if (req.body.qwenApiKey !== undefined) {
        updates.qwenApiKey = req.body.qwenApiKey || undefined;
      }

      updateSettings(updates);
      res.json(getMaskedSettings());
    } catch (error) {
      console.error("Error updating settings:", error);
      res.status(500).json({ message: "Failed to update settings" });
    }
  });

  // Speechify voices endpoint
  app.get("/api/voices", async (req, res) => {
    try {
      const apiKey = getSpeechifyApiKey();
      
      if (!apiKey) {
        return res.json({ 
          voices: [],
          message: "Speechify API key not configured"
        });
      }

      const response = await globalThis.fetch("https://api.sws.speechify.com/v1/voices", {
        headers: {
          Authorization: `Bearer ${apiKey}`,
        },
      });

      if (!response.ok) {
        return res.json({ voices: [], message: "Failed to fetch voices" });
      }

      const data = await response.json();
      const voicesList = data?.voices ?? data ?? [];
      const voices = (Array.isArray(voicesList) ? voicesList : []).map((v: any) => ({
        id: v.id,
        name: v.display_name || v.name || v.id,
        type: v.type || "shared",
        gender: v.gender || "unknown",
      }));

      res.json({ voices });
    } catch (error) {
      console.error("Error fetching voices:", error);
      res.json({ voices: [], message: "Error fetching voices" });
    }
  });

  // Custom voices endpoints
  app.get("/api/custom-voices", async (req, res) => {
    try {
      const voices = getCustomVoices();
      res.json({ voices });
    } catch (error) {
      console.error("Error fetching custom voices:", error);
      res.status(500).json({ message: "Failed to fetch custom voices" });
    }
  });

  app.post("/api/custom-voices", async (req, res) => {
    try {
      const { voiceId, name } = req.body;
      
      if (!voiceId || typeof voiceId !== "string") {
        return res.status(400).json({ message: "Voice ID is required" });
      }
      if (!name || typeof name !== "string") {
        return res.status(400).json({ message: "Name is required" });
      }

      const voice = addCustomVoice(voiceId.trim(), name.trim());
      res.json(voice);
    } catch (error) {
      console.error("Error adding custom voice:", error);
      res.status(500).json({ message: "Failed to add custom voice" });
    }
  });

  app.delete("/api/custom-voices/:id", async (req, res) => {
    try {
      const success = removeCustomVoice(req.params.id);
      if (!success) {
        return res.status(404).json({ message: "Custom voice not found" });
      }
      res.json({ success: true });
    } catch (error) {
      console.error("Error removing custom voice:", error);
      res.status(500).json({ message: "Failed to remove custom voice" });
    }
  });

  // Podcast API endpoints
  app.post("/api/podcasts", async (req, res) => {
    try {
      const validation = createPodcastSchema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({ 
          message: "Invalid input", 
          errors: validation.error.errors 
        });
      }

      const data = validation.data;
      
      if (data.inputType === "topic" && !data.topic) {
        return res.status(400).json({ message: "Topic is required when input type is 'topic'" });
      }
      if (data.inputType === "script" && !data.script) {
        return res.status(400).json({ message: "Script is required when input type is 'script'" });
      }

      const podcast = await podcastStorage.createPodcast({
        title: data.topic || "Custom Podcast",
        inputType: data.inputType,
        topic: data.topic,
        script: data.script,
        speakerCount: data.speakerCount,
        speakers: data.speakers as any,
        conversationStyle: data.conversationStyle,
      });

      // Start processing in background
      processPodcast(podcast.id, (stage, progress, message) => {
        broadcastPodcastProgress(podcast.id, {
          podcastId: podcast.id,
          stage,
          progress,
          message,
        });
      }).catch((error) => {
        console.error("Podcast processing error:", error);
        broadcastPodcastProgress(podcast.id, {
          podcastId: podcast.id,
          stage: "generating_script",
          progress: 0,
          message: `Error: ${error instanceof Error ? error.message : "Processing failed"}`,
        });
      });

      res.json(podcast);
    } catch (error) {
      console.error("Error creating podcast:", error);
      res.status(500).json({ message: "Failed to create podcast" });
    }
  });

  app.get("/api/podcasts/:id", async (req, res) => {
    try {
      const podcast = await podcastStorage.getPodcast(req.params.id);
      if (!podcast) {
        return res.status(404).json({ message: "Podcast not found" });
      }
      res.json(podcast);
    } catch (error) {
      console.error("Error fetching podcast:", error);
      res.status(500).json({ message: "Failed to fetch podcast" });
    }
  });

  app.get("/api/podcasts/:id/audio", async (req, res) => {
    try {
      const podcast = await podcastStorage.getPodcast(req.params.id);
      if (!podcast) {
        return res.status(404).json({ message: "Podcast not found" });
      }

      if (!podcast.audioPath) {
        return res.status(400).json({ message: "Audio not yet generated" });
      }

      try {
        await fs.access(podcast.audioPath);
      } catch {
        return res.status(404).json({ message: "Audio file not found" });
      }

      res.setHeader("Content-Type", "audio/mpeg");
      const fileHandle = await fs.open(podcast.audioPath, "r");
      const stream = fileHandle.createReadStream();
      stream.pipe(res);
      stream.on("close", () => fileHandle.close());
    } catch (error) {
      console.error("Error serving podcast audio:", error);
      res.status(500).json({ message: "Failed to serve audio" });
    }
  });

  app.get("/api/podcasts/:id/download", async (req, res) => {
    try {
      const podcast = await podcastStorage.getPodcast(req.params.id);
      if (!podcast) {
        return res.status(404).json({ message: "Podcast not found" });
      }

      if (!podcast.audioPath) {
        return res.status(400).json({ message: "Audio not yet generated" });
      }

      try {
        await fs.access(podcast.audioPath);
      } catch {
        return res.status(404).json({ message: "Audio file not found" });
      }

      const filename = `${podcast.title.replace(/[^a-z0-9]/gi, "_")}.mp3`;
      res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
      res.setHeader("Content-Type", "audio/mpeg");

      const fileHandle = await fs.open(podcast.audioPath, "r");
      const stream = fileHandle.createReadStream();
      stream.pipe(res);
      stream.on("close", () => fileHandle.close());
    } catch (error) {
      console.error("Error downloading podcast:", error);
      res.status(500).json({ message: "Failed to download podcast" });
    }
  });

  app.get("/api/podcasts", async (req, res) => {
    try {
      const podcasts = await podcastStorage.getAllPodcasts();
      res.json(podcasts);
    } catch (error) {
      console.error("Error fetching podcasts:", error);
      res.status(500).json({ message: "Failed to fetch podcasts" });
    }
  });

  return httpServer;
}
