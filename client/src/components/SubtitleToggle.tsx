import { Subtitles, X } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

interface SubtitleToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
}

export function SubtitleToggle({ checked, onChange }: SubtitleToggleProps) {
  return (
    <Card
      className={cn(
        "p-4 transition-all cursor-pointer hover-elevate",
        checked && "ring-2 ring-primary bg-primary/5"
      )}
      onClick={() => onChange(!checked)}
      data-testid="card-subtitle-toggle"
    >
      <div className="flex items-center gap-4">
        <div
          className={cn(
            "w-12 h-12 rounded-md flex items-center justify-center transition-colors",
            checked ? "bg-primary text-primary-foreground" : "bg-muted"
          )}
        >
          {checked ? (
            <X className="w-6 h-6" />
          ) : (
            <Subtitles className="w-6 h-6" />
          )}
        </div>
        <div className="flex-1">
          <div className="flex items-center justify-between">
            <span className="font-medium">Remove Subtitles</span>
            <Switch
              checked={checked}
              onCheckedChange={onChange}
              onClick={(e) => e.stopPropagation()}
              data-testid="switch-remove-subtitles"
            />
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            {checked
              ? "External and embedded subtitles will be removed"
              : "Keep existing subtitles in the video"}
          </p>
        </div>
      </div>
    </Card>
  );
}
