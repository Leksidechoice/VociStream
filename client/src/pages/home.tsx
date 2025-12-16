import { useState, useCallback, useEffect } from "react";
import { useLocation } from "wouter";
import { useMutation } from "@tanstack/react-query";
import { Sparkles, ArrowRight, Clock, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { VideoUploader } from "@/components/VideoUploader";
import { LanguageSelector } from "@/components/LanguageSelector";
import { VoiceStyleSelector } from "@/components/VoiceStyleSelector";
import { SubtitleToggle } from "@/components/SubtitleToggle";
import { FileDetails } from "@/components/FileDetails";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { VoiceStyle, VideoProject } from "@shared/schema";

export default function HomePage() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [sourceLanguage, setSourceLanguage] = useState("auto");
  const [targetLanguage, setTargetLanguage] = useState("en");
  const [voiceStyle, setVoiceStyle] = useState<VoiceStyle>("neutral");
  const [removeSubtitles, setRemoveSubtitles] = useState(true);
  const [videoDuration, setVideoDuration] = useState<number | undefined>();
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  const handleFileSelect = useCallback((file: File) => {
    setSelectedFile(file);
    const video = document.createElement("video");
    video.preload = "metadata";
    video.onloadedmetadata = () => {
      setVideoDuration(video.duration);
      URL.revokeObjectURL(video.src);
    };
    video.src = URL.createObjectURL(file);
  }, []);

  const handleClearFile = useCallback(() => {
    setSelectedFile(null);
    setVideoDuration(undefined);
  }, []);

  const startProcessingMutation = useMutation({
    mutationFn: async () => {
      if (!selectedFile) throw new Error("No file selected");

      setIsUploading(true);
      setUploadProgress(0);

      const formData = new FormData();
      formData.append("video", selectedFile);
      formData.append("sourceLanguage", sourceLanguage);
      formData.append("targetLanguage", targetLanguage);
      formData.append("voiceStyle", voiceStyle);
      formData.append("removeSubtitles", String(removeSubtitles));

      const progressInterval = setInterval(() => {
        setUploadProgress((prev) => Math.min(prev + 5, 95));
      }, 200);

      try {
        const response = await fetch("/api/projects", {
          method: "POST",
          body: formData,
        });

        if (!response.ok) {
          const error = await response.json();
          throw new Error(error.message || "Failed to upload video");
        }

        const project = await response.json() as VideoProject;
        setUploadProgress(100);
        return project;
      } finally {
        clearInterval(progressInterval);
        setIsUploading(false);
      }
    },
    onSuccess: (project) => {
      toast({
        title: "Video uploaded successfully",
        description: "Processing has started. You can track the progress.",
      });
      setLocation(`/processing/${project.id}`);
    },
    onError: (error: Error) => {
      toast({
        title: "Upload failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const estimatedProcessingTime = videoDuration
    ? Math.ceil((videoDuration / 60) * 2) + 1
    : undefined;

  const canStartProcessing =
    selectedFile &&
    targetLanguage &&
    !startProcessingMutation.isPending;

  return (
    <div className="min-h-screen">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 bg-primary/10 text-primary px-4 py-2 rounded-full mb-4">
            <Sparkles className="w-4 h-4" />
            <span className="text-sm font-medium">AI-Powered Video Translation</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold mb-3">
            Translate Video Narration
          </h1>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            Upload your video, select a target language, and let AI create a natural-sounding
            voice-over in any language while preserving the original visuals.
          </p>
        </div>

        <div className="grid lg:grid-cols-2 gap-8">
          <div className="space-y-6">
            <Card className="p-6">
              <h2 className="text-lg font-semibold mb-4">Upload Video</h2>
              <VideoUploader
                onFileSelect={handleFileSelect}
                selectedFile={selectedFile}
                onClear={handleClearFile}
                isUploading={isUploading}
                uploadProgress={uploadProgress}
              />
            </Card>

            {selectedFile && !isUploading && (
              <div className="space-y-6">
                <Card className="p-6">
                  <h2 className="text-lg font-semibold mb-4">Language Settings</h2>
                  <div className="space-y-4">
                    <LanguageSelector
                      value={sourceLanguage}
                      onChange={setSourceLanguage}
                      label="Source Language"
                      showAutoDetect
                    />
                    <LanguageSelector
                      value={targetLanguage}
                      onChange={setTargetLanguage}
                      label="Target Language"
                    />
                  </div>
                </Card>

                <VoiceStyleSelector value={voiceStyle} onChange={setVoiceStyle} />

                <SubtitleToggle
                  checked={removeSubtitles}
                  onChange={setRemoveSubtitles}
                />
              </div>
            )}
          </div>

          <div className="space-y-6">
            {selectedFile && (
              <>
                <FileDetails
                  filename={selectedFile.name}
                  fileSize={selectedFile.size}
                  duration={videoDuration}
                />

                <Card className="p-6 bg-gradient-to-br from-primary/5 to-primary/10">
                  <div className="space-y-4">
                    <div className="flex items-center gap-2">
                      <Clock className="w-5 h-5 text-primary" />
                      <span className="font-medium">Estimated Processing Time</span>
                    </div>
                    {estimatedProcessingTime ? (
                      <div className="flex items-baseline gap-2">
                        <span className="text-3xl font-bold">
                          ~{estimatedProcessingTime}
                        </span>
                        <span className="text-muted-foreground">minutes</span>
                      </div>
                    ) : (
                      <div className="text-muted-foreground">
                        Calculating...
                      </div>
                    )}
                    <p className="text-sm text-muted-foreground">
                      Processing time depends on video length and complexity
                    </p>
                  </div>
                </Card>

                <Button
                  size="lg"
                  className="w-full gap-2"
                  onClick={() => startProcessingMutation.mutate()}
                  disabled={!canStartProcessing}
                  data-testid="button-start-processing"
                >
                  {startProcessingMutation.isPending ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      Uploading...
                    </>
                  ) : (
                    <>
                      Start Processing
                      <ArrowRight className="w-5 h-5" />
                    </>
                  )}
                </Button>
              </>
            )}

            {!selectedFile && (
              <Card className="p-8 text-center">
                <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
                  <Sparkles className="w-8 h-8 text-muted-foreground" />
                </div>
                <h3 className="font-semibold mb-2">Ready to translate</h3>
                <p className="text-sm text-muted-foreground">
                  Upload a video to get started. We support MP4, MOV, and AVI formats.
                </p>
              </Card>
            )}

            <Card className="p-4">
              <h3 className="font-medium mb-3">How it works</h3>
              <div className="space-y-3">
                {[
                  "Upload your video in any language",
                  "AI transcribes and translates the narration",
                  "Natural voice-over is generated",
                  "Download your translated video",
                ].map((step, i) => (
                  <div key={i} className="flex items-start gap-3">
                    <div className="w-6 h-6 rounded-full bg-primary/10 text-primary flex items-center justify-center flex-shrink-0 text-sm font-medium">
                      {i + 1}
                    </div>
                    <span className="text-sm text-muted-foreground">{step}</span>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
