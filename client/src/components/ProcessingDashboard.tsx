import {
  Upload,
  Music,
  FileText,
  Search,
  Languages,
  Mic2,
  Volume2,
  Download,
  Check,
  Loader2,
  Clock,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { ProcessingStage } from "@shared/schema";

interface ProcessingDashboardProps {
  currentStage: ProcessingStage;
  stageProgress: number;
  isComplete: boolean;
  hasError: boolean;
  errorMessage?: string;
  elapsedTime: number;
  estimatedTime?: number;
}

const stages: {
  id: ProcessingStage;
  name: string;
  description: string;
  icon: typeof Upload;
}[] = [
  {
    id: "uploading",
    name: "Uploading",
    description: "Uploading video file",
    icon: Upload,
  },
  {
    id: "extracting_audio",
    name: "Extracting Audio",
    description: "Extracting audio track from video",
    icon: Music,
  },
  {
    id: "transcribing",
    name: "Transcribing",
    description: "Converting speech to text",
    icon: FileText,
  },
  {
    id: "detecting_subtitles",
    name: "Detecting Subtitles",
    description: "Scanning for burned-in subtitles",
    icon: Search,
  },
  {
    id: "translating",
    name: "Translating",
    description: "Translating content to target language",
    icon: Languages,
  },
  {
    id: "generating_narration",
    name: "Generating Narration",
    description: "Creating AI voice narration",
    icon: Mic2,
  },
  {
    id: "replacing_audio",
    name: "Replacing Audio",
    description: "Combining new narration with video",
    icon: Volume2,
  },
  {
    id: "exporting",
    name: "Exporting",
    description: "Finalizing video export",
    icon: Download,
  },
];

function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function ProcessingDashboard({
  currentStage,
  stageProgress,
  isComplete,
  hasError,
  errorMessage,
  elapsedTime,
  estimatedTime,
}: ProcessingDashboardProps) {
  const currentStageIndex = stages.findIndex((s) => s.id === currentStage);
  const overallProgress = isComplete
    ? 100
    : Math.round(((currentStageIndex + stageProgress / 100) / stages.length) * 100);

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-semibold">
              {isComplete ? "Processing Complete" : hasError ? "Processing Failed" : "Processing Video"}
            </h2>
            <p className="text-sm text-muted-foreground mt-1">
              {isComplete
                ? "Your video is ready to download"
                : hasError
                ? errorMessage
                : stages[currentStageIndex]?.description}
            </p>
          </div>
          <div className="text-right">
            <div className="text-3xl font-bold tabular-nums" data-testid="text-progress">
              {overallProgress}%
            </div>
            <div className="flex items-center gap-1 text-sm text-muted-foreground">
              <Clock className="w-3.5 h-3.5" />
              <span className="font-mono">{formatTime(elapsedTime)}</span>
              {estimatedTime && !isComplete && (
                <span className="text-muted-foreground/60">
                  / ~{formatTime(estimatedTime)}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="relative h-3 bg-muted rounded-full overflow-hidden">
          <div
            className={cn(
              "h-full rounded-full transition-all duration-500",
              hasError
                ? "bg-destructive"
                : isComplete
                ? "bg-chart-2"
                : "bg-gradient-to-r from-primary via-primary/80 to-primary animate-progress-bar"
            )}
            style={{ width: `${overallProgress}%` }}
          />
        </div>
      </div>

      <div className="space-y-3">
        {stages.map((stage, index) => {
          const Icon = stage.icon;
          const isCurrent = stage.id === currentStage && !isComplete;
          const isCompleted = index < currentStageIndex || isComplete;
          const isPending = index > currentStageIndex && !isComplete;

          return (
            <Card
              key={stage.id}
              className={cn(
                "transition-all duration-300",
                isCurrent && "ring-2 ring-primary shadow-md"
              )}
              data-testid={`stage-${stage.id}`}
            >
              <div className="p-4 flex items-center gap-4">
                <div
                  className={cn(
                    "w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 transition-colors",
                    isCompleted
                      ? "bg-chart-2 text-white"
                      : isCurrent
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground"
                  )}
                >
                  {isCompleted ? (
                    <Check className="w-5 h-5" />
                  ) : isCurrent ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <Icon className="w-5 h-5" />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        "font-medium",
                        isPending && "text-muted-foreground"
                      )}
                    >
                      {stage.name}
                    </span>
                    {isCurrent && (
                      <Badge variant="default" size="sm" className="animate-pulse-glow">
                        In Progress
                      </Badge>
                    )}
                    {isCompleted && (
                      <Badge variant="secondary" size="sm" className="bg-chart-2/10 text-chart-2">
                        Complete
                      </Badge>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground truncate">
                    {stage.description}
                  </p>
                </div>

                {isCurrent && (
                  <div className="w-24">
                    <Progress value={stageProgress} className="h-1.5" />
                  </div>
                )}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
