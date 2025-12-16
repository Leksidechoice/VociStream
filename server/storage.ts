import type { VideoProject, ProcessingStage, VoiceStyle } from "@shared/schema";
import { randomUUID } from "crypto";

export interface IStorage {
  createProject(project: Omit<VideoProject, "id" | "createdAt" | "updatedAt">): Promise<VideoProject>;
  getProject(id: string): Promise<VideoProject | undefined>;
  updateProject(id: string, updates: Partial<VideoProject>): Promise<VideoProject | undefined>;
  deleteProject(id: string): Promise<boolean>;
  getAllProjects(): Promise<VideoProject[]>;
}

export class MemStorage implements IStorage {
  private projects: Map<string, VideoProject>;

  constructor() {
    this.projects = new Map();
  }

  async createProject(
    project: Omit<VideoProject, "id" | "createdAt" | "updatedAt">
  ): Promise<VideoProject> {
    const id = randomUUID();
    const now = new Date();
    const newProject: VideoProject = {
      ...project,
      id,
      createdAt: now,
      updatedAt: now,
    };
    this.projects.set(id, newProject);
    return newProject;
  }

  async getProject(id: string): Promise<VideoProject | undefined> {
    return this.projects.get(id);
  }

  async updateProject(
    id: string,
    updates: Partial<VideoProject>
  ): Promise<VideoProject | undefined> {
    const project = this.projects.get(id);
    if (!project) return undefined;

    const updatedProject: VideoProject = {
      ...project,
      ...updates,
      updatedAt: new Date(),
    };
    this.projects.set(id, updatedProject);
    return updatedProject;
  }

  async deleteProject(id: string): Promise<boolean> {
    return this.projects.delete(id);
  }

  async getAllProjects(): Promise<VideoProject[]> {
    return Array.from(this.projects.values()).sort(
      (a, b) => b.createdAt.getTime() - a.createdAt.getTime()
    );
  }
}

export const storage = new MemStorage();
