import { Languages, Settings, Mic } from "lucide-react";
import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "./ThemeToggle";

export function Header() {
  const [location] = useLocation();
  
  return (
    <header className="border-b bg-card/50 backdrop-blur-sm sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-4">
          <Link href="/">
            <div className="flex items-center gap-3 hover-elevate rounded-md p-1 -m-1 cursor-pointer">
              <div className="w-10 h-10 bg-primary rounded-md flex items-center justify-center">
                <Languages className="w-5 h-5 text-primary-foreground" />
              </div>
              <div>
                <h1 className="font-semibold text-lg">VoiceOver AI</h1>
                <p className="text-xs text-muted-foreground hidden sm:block">
                  Video Narration Translator
                </p>
              </div>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <Link href="/podcast">
              <Button 
                variant={location === "/podcast" ? "secondary" : "ghost"} 
                size="icon"
                data-testid="button-podcast"
              >
                <Mic className="w-5 h-5" />
              </Button>
            </Link>
            <Link href="/settings">
              <Button 
                variant={location === "/settings" ? "secondary" : "ghost"} 
                size="icon"
                data-testid="button-settings"
              >
                <Settings className="w-5 h-5" />
              </Button>
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </div>
    </header>
  );
}
