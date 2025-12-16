import { Mic, Film, Zap, Wind, Check } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { VoiceStyle } from "@shared/schema";

interface VoiceStyleSelectorProps {
  value: VoiceStyle;
  onChange: (value: VoiceStyle) => void;
}

const voiceStyles: {
  id: VoiceStyle;
  name: string;
  description: string;
  icon: typeof Mic;
}[] = [
  {
    id: "neutral",
    name: "Neutral",
    description: "Clear and balanced tone for general content",
    icon: Mic,
  },
  {
    id: "documentary",
    name: "Documentary",
    description: "Professional narration style for educational content",
    icon: Film,
  },
  {
    id: "energetic",
    name: "Energetic",
    description: "Dynamic and engaging for marketing or vlogs",
    icon: Zap,
  },
  {
    id: "calm",
    name: "Calm",
    description: "Soothing and relaxed for meditation or ASMR",
    icon: Wind,
  },
];

export function VoiceStyleSelector({ value, onChange }: VoiceStyleSelectorProps) {
  return (
    <div className="space-y-3">
      <label className="text-sm font-medium">Voice Style</label>
      <div className="grid grid-cols-2 gap-3">
        {voiceStyles.map((style) => {
          const Icon = style.icon;
          const isSelected = value === style.id;

          return (
            <button
              key={style.id}
              onClick={() => onChange(style.id)}
              className="text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-md"
              data-testid={`button-voice-${style.id}`}
            >
              <Card
                className={cn(
                  "p-4 transition-all cursor-pointer hover-elevate",
                  isSelected && "ring-2 ring-primary bg-primary/5"
                )}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={cn(
                      "w-10 h-10 rounded-md flex items-center justify-center flex-shrink-0 transition-colors",
                      isSelected ? "bg-primary text-primary-foreground" : "bg-muted"
                    )}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{style.name}</span>
                      {isSelected && (
                        <Check className="w-4 h-4 text-primary flex-shrink-0" />
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
                      {style.description}
                    </p>
                  </div>
                </div>
              </Card>
            </button>
          );
        })}
      </div>
    </div>
  );
}
