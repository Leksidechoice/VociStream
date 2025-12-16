import type { PodcastProject, PodcastScene, PodcastSpeaker, PodcastStage } from "@shared/schema";
import { randomUUID } from "crypto";

type CreatePodcastInput = {
  title: string;
  inputType: "topic" | "script";
  topic?: string;
  script?: string;
  speakerCount: 2 | 3;
  speakers: PodcastSpeaker[];
  conversationStyle: "casual" | "informative" | "humorous" | "professional";
};

class PodcastStorage {
  private podcasts: Map<string, PodcastProject>;

  constructor() {
    this.podcasts = new Map();
  }

  async createPodcast(input: CreatePodcastInput): Promise<PodcastProject> {
    const id = randomUUID();
    const now = new Date();
    const podcast: PodcastProject = {
      id,
      title: input.title,
      inputType: input.inputType,
      topic: input.topic,
      script: input.script,
      speakerCount: input.speakerCount,
      speakers: input.speakers,
      scenes: [],
      conversationStyle: input.conversationStyle,
      status: "pending",
      stageProgress: 0,
      createdAt: now,
      updatedAt: now,
    };
    this.podcasts.set(id, podcast);
    return podcast;
  }

  async getPodcast(id: string): Promise<PodcastProject | undefined> {
    return this.podcasts.get(id);
  }

  async updatePodcast(
    id: string,
    updates: Partial<PodcastProject>
  ): Promise<PodcastProject | undefined> {
    const podcast = this.podcasts.get(id);
    if (!podcast) return undefined;

    const updatedPodcast: PodcastProject = {
      ...podcast,
      ...updates,
      updatedAt: new Date(),
    };
    this.podcasts.set(id, updatedPodcast);
    return updatedPodcast;
  }

  async deletePodcast(id: string): Promise<boolean> {
    return this.podcasts.delete(id);
  }

  async getAllPodcasts(): Promise<PodcastProject[]> {
    return Array.from(this.podcasts.values()).sort(
      (a, b) => b.createdAt.getTime() - a.createdAt.getTime()
    );
  }
}

export const podcastStorage = new PodcastStorage();
