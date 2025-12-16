import { Link } from "wouter";
import { Video, Mic, Settings, ArrowRight, Sparkles } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

const features = [
  {
    title: "Video Translation",
    description: "Translate video narration to any language with AI voice-over",
    icon: Video,
    href: "/video",
    color: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
  },
  {
    title: "Podcast Generator",
    description: "Create multi-speaker podcasts from topics or scripts",
    icon: Mic,
    href: "/podcast",
    color: "bg-purple-500/10 text-purple-600 dark:text-purple-400",
  },
  {
    title: "Settings",
    description: "Configure API keys, voices, and system prompts",
    icon: Settings,
    href: "/settings",
    color: "bg-gray-500/10 text-gray-600 dark:text-gray-400",
  },
];

export default function DashboardPage() {
  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center">
            <Sparkles className="w-5 h-5 text-primary" />
          </div>
          <h1 className="text-2xl font-bold">Welcome to VoiceOver AI</h1>
        </div>
        <p className="text-muted-foreground">
          AI-powered video translation and podcast generation platform
        </p>
      </div>

      <div className="mb-8">
        <h2 className="text-lg font-semibold mb-4">Quick Actions</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {features.map((feature) => (
            <Link key={feature.href} href={feature.href} data-testid={`card-${feature.title.toLowerCase().replace(/\s+/g, '-')}`}>
              <Card className="h-full hover-elevate cursor-pointer transition-shadow">
                <CardHeader className="pb-3">
                  <div className={`w-10 h-10 rounded-md flex items-center justify-center ${feature.color} mb-2`}>
                    <feature.icon className="w-5 h-5" />
                  </div>
                  <CardTitle className="text-base">{feature.title}</CardTitle>
                  <CardDescription className="text-sm">
                    {feature.description}
                  </CardDescription>
                </CardHeader>
                <CardContent className="pt-0">
                  <Button variant="ghost" size="sm" className="gap-1 px-0" data-testid={`button-${feature.title.toLowerCase().replace(/\s+/g, '-')}-start`}>
                    Get started <ArrowRight className="w-4 h-4" />
                  </Button>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Video className="w-4 h-4" />
              Video Translation
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="text-sm text-muted-foreground">
              Upload videos and translate narration to 12+ languages with natural AI voices.
            </div>
            <ul className="text-sm space-y-2">
              <li className="flex items-start gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-primary mt-2" />
                <span>Automatic speech transcription</span>
              </li>
              <li className="flex items-start gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-primary mt-2" />
                <span>AI-powered translation</span>
              </li>
              <li className="flex items-start gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-primary mt-2" />
                <span>Natural voice synthesis</span>
              </li>
              <li className="flex items-start gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-primary mt-2" />
                <span>Subtitle detection & removal</span>
              </li>
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Mic className="w-4 h-4" />
              Podcast Generator
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="text-sm text-muted-foreground">
              Generate multi-speaker podcasts from topics or your own scripts.
            </div>
            <ul className="text-sm space-y-2">
              <li className="flex items-start gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-primary mt-2" />
                <span>AI script generation</span>
              </li>
              <li className="flex items-start gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-primary mt-2" />
                <span>2-3 speaker conversations</span>
              </li>
              <li className="flex items-start gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-primary mt-2" />
                <span>Custom voice selection</span>
              </li>
              <li className="flex items-start gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-primary mt-2" />
                <span>MP3 download</span>
              </li>
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
