import { pgTable, text, varchar, integer, timestamp, boolean, real } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const processingStages = [
  "uploading",
  "extracting_audio",
  "transcribing",
  "detecting_subtitles",
  "translating",
  "generating_narration",
  "replacing_audio",
  "exporting"
] as const;

export type ProcessingStage = typeof processingStages[number];

export const voiceStyles = ["neutral", "documentary", "energetic", "calm"] as const;
export type VoiceStyle = typeof voiceStyles[number];

export const supportedLanguages = [
  { code: "en", name: "English" },
  { code: "es", name: "Spanish" },
  { code: "fr", name: "French" },
  { code: "de", name: "German" },
  { code: "it", name: "Italian" },
  { code: "pt", name: "Portuguese" },
  { code: "zh", name: "Chinese" },
  { code: "ja", name: "Japanese" },
  { code: "ko", name: "Korean" },
  { code: "ar", name: "Arabic" },
  { code: "hi", name: "Hindi" },
  { code: "ru", name: "Russian" },
] as const;

export const videoProjects = pgTable("video_projects", {
  id: varchar("id").primaryKey(),
  filename: text("filename").notNull(),
  originalPath: text("original_path").notNull(),
  processedPath: text("processed_path"),
  duration: real("duration").notNull().default(0),
  fileSize: integer("file_size").notNull(),
  sourceLanguage: text("source_language"),
  targetLanguage: text("target_language").notNull(),
  voiceStyle: text("voice_style").notNull().default("neutral"),
  removeSubtitles: boolean("remove_subtitles").notNull().default(false),
  status: text("status").notNull().default("pending"),
  currentStage: text("current_stage"),
  stageProgress: real("stage_progress").notNull().default(0),
  transcription: text("transcription"),
  translation: text("translation"),
  detectedSubtitles: boolean("detected_subtitles"),
  errorMessage: text("error_message"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertVideoProjectSchema = createInsertSchema(videoProjects).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertVideoProject = z.infer<typeof insertVideoProjectSchema>;
export type VideoProject = typeof videoProjects.$inferSelect;

export interface ProcessingProgress {
  projectId: string;
  stage: ProcessingStage;
  progress: number;
  message: string;
}

export const videoProjectSchema = z.object({
  id: z.string(),
  filename: z.string(),
  originalPath: z.string(),
  processedPath: z.string().optional().nullable(),
  duration: z.number(),
  fileSize: z.number(),
  sourceLanguage: z.string().optional().nullable(),
  targetLanguage: z.string(),
  voiceStyle: z.enum(voiceStyles),
  removeSubtitles: z.boolean(),
  status: z.enum(["pending", "processing", "completed", "error"]),
  currentStage: z.enum(processingStages).optional().nullable(),
  stageProgress: z.number(),
  transcription: z.string().optional().nullable(),
  translation: z.string().optional().nullable(),
  detectedSubtitles: z.boolean().optional().nullable(),
  errorMessage: z.string().optional().nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const createProjectSchema = z.object({
  targetLanguage: z.string(),
  voiceStyle: z.enum(voiceStyles),
  removeSubtitles: z.boolean(),
});

export type CreateProjectInput = z.infer<typeof createProjectSchema>;

export const users = pgTable("users", {
  id: varchar("id").primaryKey(),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

// Podcast Types
export const podcastVoices = [
  { id: "george", name: "George", description: "Professional male voice" },
  { id: "mia", name: "Mia", description: "Energetic female voice" },
  { id: "henry", name: "Henry", description: "Documentary narrator" },
  { id: "oliver", name: "Oliver", description: "Calm male voice" },
  { id: "chloe", name: "Chloe", description: "Friendly female voice" },
  { id: "kristy", name: "Kristy", description: "Warm female voice" },
] as const;

export type PodcastVoiceId = typeof podcastVoices[number]["id"];

export const podcastStages = [
  "generating_script",
  "converting_speech",
  "assembling_audio",
  "exporting"
] as const;

export type PodcastStage = typeof podcastStages[number];

export interface PodcastScene {
  id: string;
  speaker: string;
  text: string;
  audioPath?: string;
}

export interface PodcastSpeaker {
  name: string;
  voiceId: PodcastVoiceId;
}

export interface PodcastProject {
  id: string;
  title: string;
  inputType: "topic" | "script";
  topic?: string;
  script?: string;
  speakerCount: 2 | 3;
  speakers: PodcastSpeaker[];
  scenes: PodcastScene[];
  conversationStyle: "casual" | "informative" | "humorous" | "professional";
  status: "pending" | "processing" | "completed" | "error";
  currentStage?: PodcastStage;
  stageProgress: number;
  audioPath?: string;
  errorMessage?: string;
  createdAt: Date;
  updatedAt: Date;
}

export const createPodcastSchema = z.object({
  inputType: z.enum(["topic", "script"]),
  topic: z.string().optional(),
  script: z.string().optional(),
  speakerCount: z.union([z.literal(2), z.literal(3)]),
  speakers: z.array(z.object({
    name: z.string(),
    voiceId: z.string(),
  })).min(2).max(3),
  conversationStyle: z.enum(["casual", "informative", "humorous", "professional"]),
});

export type CreatePodcastInput = z.infer<typeof createPodcastSchema>;
