import { Check, ChevronDown, Globe, Search } from "lucide-react";
import { useState, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { supportedLanguages } from "@shared/schema";

interface LanguageSelectorProps {
  value: string;
  onChange: (value: string) => void;
  label: string;
  showAutoDetect?: boolean;
  detectedLanguage?: string;
}

export function LanguageSelector({
  value,
  onChange,
  label,
  showAutoDetect = false,
  detectedLanguage,
}: LanguageSelectorProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const filteredLanguages = useMemo(() => {
    if (!search) return supportedLanguages;
    const lowerSearch = search.toLowerCase();
    return supportedLanguages.filter(
      (lang) =>
        lang.name.toLowerCase().includes(lowerSearch) ||
        lang.code.toLowerCase().includes(lowerSearch)
    );
  }, [search]);

  const selectedLanguage = supportedLanguages.find((l) => l.code === value);
  const detectedLang = detectedLanguage
    ? supportedLanguages.find((l) => l.code === detectedLanguage)
    : null;

  return (
    <div className="space-y-2">
      <label className="text-sm font-medium">{label}</label>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            role="combobox"
            aria-expanded={open}
            className="w-full justify-between h-12"
            data-testid={`select-${label.toLowerCase().replace(/\s/g, "-")}`}
          >
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-muted-foreground" />
              {showAutoDetect && value === "auto" ? (
                <span className="flex items-center gap-2">
                  Auto-detect
                  {detectedLang && (
                    <Badge variant="secondary" size="sm">
                      {detectedLang.name}
                    </Badge>
                  )}
                </span>
              ) : selectedLanguage ? (
                <span>{selectedLanguage.name}</span>
              ) : (
                <span className="text-muted-foreground">Select language...</span>
              )}
            </div>
            <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[300px] p-0" align="start">
          <div className="p-2 border-b">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search languages..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
                data-testid="input-language-search"
              />
            </div>
          </div>
          <ScrollArea className="h-[280px]">
            <div className="p-1">
              {showAutoDetect && (
                <button
                  onClick={() => {
                    onChange("auto");
                    setOpen(false);
                    setSearch("");
                  }}
                  className={cn(
                    "w-full flex items-center gap-3 px-3 py-2 rounded-md text-left transition-colors hover-elevate",
                    value === "auto" && "bg-primary/10"
                  )}
                  data-testid="option-auto-detect"
                >
                  <div className="w-5 h-5 flex items-center justify-center">
                    {value === "auto" && <Check className="w-4 h-4 text-primary" />}
                  </div>
                  <div>
                    <span className="font-medium">Auto-detect</span>
                    <p className="text-xs text-muted-foreground">
                      Automatically detect source language
                    </p>
                  </div>
                </button>
              )}
              {filteredLanguages.map((lang) => (
                <button
                  key={lang.code}
                  onClick={() => {
                    onChange(lang.code);
                    setOpen(false);
                    setSearch("");
                  }}
                  className={cn(
                    "w-full flex items-center gap-3 px-3 py-2 rounded-md text-left transition-colors hover-elevate",
                    value === lang.code && "bg-primary/10"
                  )}
                  data-testid={`option-lang-${lang.code}`}
                >
                  <div className="w-5 h-5 flex items-center justify-center">
                    {value === lang.code && (
                      <Check className="w-4 h-4 text-primary" />
                    )}
                  </div>
                  <span>{lang.name}</span>
                </button>
              ))}
              {filteredLanguages.length === 0 && (
                <div className="text-center py-6 text-muted-foreground">
                  No languages found
                </div>
              )}
            </div>
          </ScrollArea>
        </PopoverContent>
      </Popover>
    </div>
  );
}
