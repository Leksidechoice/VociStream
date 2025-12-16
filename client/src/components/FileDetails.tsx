import { FileVideo, Clock, HardDrive, Film } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface FileDetailsProps {
  filename: string;
  fileSize: number;
  duration?: number;
  format?: string;
}

export function FileDetails({ filename, fileSize, duration, format }: FileDetailsProps) {
  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024 * 1024) {
      return `${(bytes / 1024).toFixed(1)} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const formatDuration = (seconds: number): string => {
    const hours = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);

    if (hours > 0) {
      return `${hours}:${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
    }
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const getFormatFromFilename = (name: string): string => {
    const ext = name.split(".").pop()?.toUpperCase() || "MP4";
    return ext;
  };

  return (
    <Card className="p-4">
      <div className="flex items-start gap-4">
        <div className="w-12 h-12 bg-primary/10 rounded-md flex items-center justify-center flex-shrink-0">
          <FileVideo className="w-6 h-6 text-primary" />
        </div>
        <div className="flex-1 min-w-0 space-y-3">
          <div>
            <h4 className="font-medium truncate" data-testid="text-file-name">
              {filename}
            </h4>
            <Badge variant="secondary" size="sm" className="mt-1">
              {format || getFormatFromFilename(filename)}
            </Badge>
          </div>

          <div className="grid grid-cols-2 gap-4">
            {duration !== undefined && (
              <div className="flex items-center gap-2 text-sm">
                <Clock className="w-4 h-4 text-muted-foreground" />
                <span className="font-mono" data-testid="text-duration">
                  {formatDuration(duration)}
                </span>
              </div>
            )}
            <div className="flex items-center gap-2 text-sm">
              <HardDrive className="w-4 h-4 text-muted-foreground" />
              <span className="font-mono" data-testid="text-file-size">
                {formatFileSize(fileSize)}
              </span>
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}
