import { useState, useCallback } from "react";
import { useLocation } from "wouter";
import { useMutation } from "@tanstack/react-query";
import { ArrowRight, Clock, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { VideoUploader } from "@/components/VideoUploader";
import { LanguageSelector } from "@/components/LanguageSelector";
import { VoiceStyleSelector } from "@/components/VoiceStyleSelector";
import { SubtitleToggle } from "@/components/SubtitleToggle";
import { FileDetails } from "@/components/FileDetails";
import { useToast } from "@/hooks/use-toast";
import type { VoiceStyle, VideoProject } from "@shared/schema";

export default function VideoPage() {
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
    <div className="p-6 max-w-5xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold mb-1">Video Translation</h1>
        <p className="text-muted-foreground">
          Upload a video and translate its narration to any language
        </p>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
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
            <Card className="p-6">
              <h3 className="font-medium mb-3">Supported Formats</h3>
              <ul className="text-sm text-muted-foreground space-y-2">
                <li>MP4, MOV, AVI, WebM</li>
                <li>Up to 500MB file size</li>
                <li>Videos up to 30 minutes</li>
              </ul>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
