import { useEffect, useState, useRef } from "react";
import { useParams, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Download, RotateCcw, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ProcessingDashboard } from "@/components/ProcessingDashboard";
import { VideoPreview } from "@/components/VideoPreview";
import { Badge } from "@/components/ui/badge";
import { supportedLanguages } from "@shared/schema";
import type { VideoProject, ProcessingProgress } from "@shared/schema";

export default function ProcessingPage() {
  const { id } = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const [elapsedTime, setElapsedTime] = useState(0);
  const wsRef = useRef<WebSocket | null>(null);
  const [liveProgress, setLiveProgress] = useState<ProcessingProgress | null>(null);

  const { data: project, refetch } = useQuery<VideoProject>({
    queryKey: ["/api/projects", id],
    refetchInterval: (query) => {
      const data = query.state.data as VideoProject | undefined;
      if (data?.status === "completed" || data?.status === "error") {
        return false;
      }
      return 2000;
    },
  });

  useEffect(() => {
    if (!id) return;

    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws/progress/${id}`);
    wsRef.current = ws;

    ws.onmessage = (event) => {
      try {
        const progress = JSON.parse(event.data) as ProcessingProgress;
        setLiveProgress(progress);
      } catch (e) {
        console.error("Failed to parse progress update:", e);
      }
    };

    ws.onerror = (error) => {
      console.error("WebSocket error:", error);
    };

    return () => {
      ws.close();
    };
  }, [id]);

  useEffect(() => {
    if (project?.status === "processing") {
      const interval = setInterval(() => {
        setElapsedTime((prev) => prev + 1);
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [project?.status]);

  useEffect(() => {
    if (project?.status === "completed" || project?.status === "error") {
      refetch();
    }
  }, [liveProgress, project?.status, refetch]);

  const getLanguageName = (code: string) => {
    return supportedLanguages.find((l) => l.code === code)?.name || code;
  };

  const handleDownload = () => {
    if (project?.processedPath) {
      window.open(`/api/projects/${id}/download`, "_blank");
    }
  };

  const handleProcessAnother = () => {
    setLocation("/");
  };

  if (!project) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  const currentStage = liveProgress?.stage || project.currentStage || "uploading";
  const stageProgress = liveProgress?.progress || project.stageProgress || 0;
  const isComplete = project.status === "completed";
  const hasError = project.status === "error";

  return (
    <div className="min-h-screen">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <Button
          variant="ghost"
          onClick={handleProcessAnother}
          className="mb-6 gap-2"
          data-testid="button-back"
        >
          <ArrowLeft className="w-4 h-4" />
          Process Another Video
        </Button>

        <div className="grid lg:grid-cols-5 gap-8">
          <div className="lg:col-span-3">
            <ProcessingDashboard
              currentStage={currentStage}
              stageProgress={stageProgress}
              isComplete={isComplete}
              hasError={hasError}
              errorMessage={project.errorMessage}
              elapsedTime={elapsedTime}
              estimatedTime={project.duration ? Math.ceil(project.duration / 30) * 60 : undefined}
            />
          </div>

          <div className="lg:col-span-2 space-y-6">
            <Card className="p-6">
              <h3 className="font-semibold mb-4">Project Details</h3>
              <div className="space-y-4">
                <div>
                  <p className="text-sm text-muted-foreground mb-1">File</p>
                  <p className="font-medium truncate">{project.filename}</p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-muted-foreground mb-1">From</p>
                    <Badge variant="secondary">
                      {project.sourceLanguage
                        ? getLanguageName(project.sourceLanguage)
                        : "Auto-detect"}
                    </Badge>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground mb-1">To</p>
                    <Badge variant="default">
                      {getLanguageName(project.targetLanguage)}
                    </Badge>
                  </div>
                </div>

                <div>
                  <p className="text-sm text-muted-foreground mb-1">Voice Style</p>
                  <p className="font-medium capitalize">{project.voiceStyle}</p>
                </div>

                <div>
                  <p className="text-sm text-muted-foreground mb-1">Subtitle Removal</p>
                  <p className="font-medium">
                    {project.removeSubtitles ? "Enabled" : "Disabled"}
                  </p>
                </div>
              </div>
            </Card>

            {isComplete && project.processedPath && (
              <div className="space-y-4">
                <VideoPreview
                  src={`/api/projects/${id}/preview`}
                  title="Processed Video"
                />

                <Button
                  size="lg"
                  className="w-full gap-2"
                  onClick={handleDownload}
                  data-testid="button-download"
                >
                  <Download className="w-5 h-5" />
                  Download Video
                </Button>
              </div>
            )}

            {hasError && (
              <Card className="p-6 border-destructive bg-destructive/5">
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-full bg-destructive/20 flex items-center justify-center flex-shrink-0">
                    <AlertCircle className="w-5 h-5 text-destructive" />
                  </div>
                  <div>
                    <h4 className="font-semibold text-destructive">Processing Failed</h4>
                    <p className="text-sm text-muted-foreground mt-1">
                      {project.errorMessage || "An unexpected error occurred"}
                    </p>
                    <Button
                      variant="outline"
                      size="sm"
                      className="mt-4 gap-2"
                      onClick={handleProcessAnother}
                    >
                      <RotateCcw className="w-4 h-4" />
                      Try Again
                    </Button>
                  </div>
                </div>
              </Card>
            )}

            {liveProgress?.message && !isComplete && !hasError && (
              <Card className="p-4">
                <p className="text-sm text-muted-foreground">{liveProgress.message}</p>
              </Card>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
