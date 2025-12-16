import { useState, useEffect, useRef } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { 
  Mic, 
  Users, 
  Play, 
  Pause, 
  Download, 
  Loader2, 
  Sparkles,
  FileText,
  MessageSquare
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { podcastVoices, type PodcastProject, type PodcastStage } from "@shared/schema";

const stageLabels: Record<PodcastStage, string> = {
  generating_script: "Generating Script",
  converting_speech: "Converting to Speech",
  assembling_audio: "Assembling Audio",
  exporting: "Exporting",
};

const conversationStyles = [
  { value: "casual", label: "Casual", description: "Friendly and relaxed" },
  { value: "informative", label: "Informative", description: "Educational and fact-based" },
  { value: "humorous", label: "Humorous", description: "Witty and entertaining" },
  { value: "professional", label: "Professional", description: "Formal and authoritative" },
];

interface Speaker {
  name: string;
  voiceId: string;
}

export default function PodcastPage() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const audioRef = useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  // Form state
  const [inputType, setInputType] = useState<"topic" | "script">("topic");
  const [topic, setTopic] = useState("");
  const [script, setScript] = useState("");
  const [speakerCount, setSpeakerCount] = useState<2 | 3>(2);
  const [speakers, setSpeakers] = useState<Speaker[]>([
    { name: "Host", voiceId: "george" },
    { name: "Guest", voiceId: "mia" },
  ]);
  const [conversationStyle, setConversationStyle] = useState<"casual" | "informative" | "humorous" | "professional">("casual");

  // Processing state
  const [activePodcastId, setActivePodcastId] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ stage: PodcastStage; progress: number; message: string } | null>(null);

  // Query for active podcast
  const { data: podcast, refetch: refetchPodcast } = useQuery<PodcastProject>({
    queryKey: ["/api/podcasts", activePodcastId],
    enabled: !!activePodcastId,
  });

  // Update speakers when count changes
  useEffect(() => {
    if (speakerCount === 2 && speakers.length !== 2) {
      setSpeakers([
        { name: "Host", voiceId: "george" },
        { name: "Guest", voiceId: "mia" },
      ]);
    } else if (speakerCount === 3 && speakers.length !== 3) {
      setSpeakers([
        { name: "Host", voiceId: "george" },
        { name: "Guest 1", voiceId: "mia" },
        { name: "Guest 2", voiceId: "henry" },
      ]);
    }
  }, [speakerCount]);

  // WebSocket for progress
  useEffect(() => {
    if (!activePodcastId) return;

    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws/podcast/${activePodcastId}`);

    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      setProgress({
        stage: data.stage,
        progress: data.progress,
        message: data.message,
      });
      
      if (data.stage === "exporting" && data.progress === 100) {
        refetchPodcast();
      }
    };

    ws.onerror = () => {
      console.error("WebSocket error");
    };

    return () => {
      ws.close();
    };
  }, [activePodcastId, refetchPodcast]);

  const createPodcastMutation = useMutation({
    mutationFn: async () => {
      const body = {
        inputType,
        topic: inputType === "topic" ? topic : undefined,
        script: inputType === "script" ? script : undefined,
        speakerCount,
        speakers,
        conversationStyle,
      };
      const response = await apiRequest("POST", "/api/podcasts", body);
      return response.json();
    },
    onSuccess: (data: PodcastProject) => {
      setActivePodcastId(data.id);
      toast({
        title: "Podcast creation started",
        description: "Your podcast is being generated...",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to create podcast",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = () => {
    if (inputType === "topic" && !topic.trim()) {
      toast({
        title: "Topic required",
        description: "Please enter a topic for your podcast",
        variant: "destructive",
      });
      return;
    }
    if (inputType === "script" && !script.trim()) {
      toast({
        title: "Script required",
        description: "Please enter a script for your podcast",
        variant: "destructive",
      });
      return;
    }
    createPodcastMutation.mutate();
  };

  const updateSpeaker = (index: number, field: "name" | "voiceId", value: string) => {
    setSpeakers(prev => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  };

  const togglePlayback = () => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
    } else {
      audioRef.current.play();
    }
    setIsPlaying(!isPlaying);
  };

  const handleReset = () => {
    setActivePodcastId(null);
    setProgress(null);
    setTopic("");
    setScript("");
  };

  const isProcessing = podcast?.status === "processing" || createPodcastMutation.isPending;
  const isCompleted = podcast?.status === "completed";
  const hasError = podcast?.status === "error";

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-primary/10 rounded-full mb-4">
            <Mic className="w-8 h-8 text-primary" />
          </div>
          <h1 className="text-3xl font-bold mb-2">AI Podcast Generator</h1>
          <p className="text-muted-foreground">
            Create natural dialogue podcasts from a topic or script using AI voices
          </p>
        </div>

        {!activePodcastId ? (
          <div className="space-y-6">
            {/* Input Type Selection */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <MessageSquare className="w-5 h-5" />
                  Input Type
                </CardTitle>
                <CardDescription>
                  Choose whether to generate from a topic or provide your own script
                </CardDescription>
              </CardHeader>
              <CardContent>
                <RadioGroup 
                  value={inputType} 
                  onValueChange={(v) => setInputType(v as "topic" | "script")}
                  className="flex gap-4"
                >
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="topic" id="input-topic" data-testid="radio-topic" />
                    <Label htmlFor="input-topic" className="flex items-center gap-2 cursor-pointer">
                      <Sparkles className="w-4 h-4" />
                      Generate from Topic
                    </Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="script" id="input-script" data-testid="radio-script" />
                    <Label htmlFor="input-script" className="flex items-center gap-2 cursor-pointer">
                      <FileText className="w-4 h-4" />
                      Provide Script
                    </Label>
                  </div>
                </RadioGroup>
              </CardContent>
            </Card>

            {/* Topic or Script Input */}
            <Card>
              <CardHeader>
                <CardTitle>
                  {inputType === "topic" ? "Podcast Topic" : "Podcast Script"}
                </CardTitle>
                <CardDescription>
                  {inputType === "topic" 
                    ? "AI will generate a natural conversation about this topic"
                    : "Paste your script and AI will structure it into dialogue"
                  }
                </CardDescription>
              </CardHeader>
              <CardContent>
                {inputType === "topic" ? (
                  <Input
                    placeholder="e.g., The future of artificial intelligence, Climate change solutions, Space exploration..."
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    data-testid="input-topic"
                  />
                ) : (
                  <Textarea
                    placeholder="Paste your script here. You can include speaker names like 'Host:' or 'Guest:' or let AI assign them automatically..."
                    value={script}
                    onChange={(e) => setScript(e.target.value)}
                    className="min-h-[200px]"
                    data-testid="input-script"
                  />
                )}
              </CardContent>
            </Card>

            {/* Conversation Style */}
            <Card>
              <CardHeader>
                <CardTitle>Conversation Style</CardTitle>
                <CardDescription>
                  Set the tone and style of the conversation
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Select value={conversationStyle} onValueChange={(v: any) => setConversationStyle(v)}>
                  <SelectTrigger data-testid="select-style">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {conversationStyles.map((style) => (
                      <SelectItem key={style.value} value={style.value}>
                        <div className="flex flex-col">
                          <span>{style.label}</span>
                          <span className="text-xs text-muted-foreground">{style.description}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </CardContent>
            </Card>

            {/* Speakers Configuration */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Users className="w-5 h-5" />
                  Speakers
                </CardTitle>
                <CardDescription>
                  Configure the number of speakers and their voices
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label className="mb-2 block">Number of Speakers</Label>
                  <RadioGroup
                    value={String(speakerCount)}
                    onValueChange={(v) => setSpeakerCount(parseInt(v) as 2 | 3)}
                    className="flex gap-4"
                  >
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="2" id="speakers-2" data-testid="radio-speakers-2" />
                      <Label htmlFor="speakers-2" className="cursor-pointer">2 Speakers</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="3" id="speakers-3" data-testid="radio-speakers-3" />
                      <Label htmlFor="speakers-3" className="cursor-pointer">3 Speakers</Label>
                    </div>
                  </RadioGroup>
                </div>

                <div className="space-y-3">
                  {speakers.map((speaker, index) => (
                    <div key={index} className="flex gap-3 items-end">
                      <div className="flex-1">
                        <Label className="text-sm mb-1 block">Speaker {index + 1} Name</Label>
                        <Input
                          value={speaker.name}
                          onChange={(e) => updateSpeaker(index, "name", e.target.value)}
                          placeholder="Enter name"
                          data-testid={`input-speaker-${index}-name`}
                        />
                      </div>
                      <div className="flex-1">
                        <Label className="text-sm mb-1 block">Voice</Label>
                        <Select 
                          value={speaker.voiceId} 
                          onValueChange={(v) => updateSpeaker(index, "voiceId", v)}
                        >
                          <SelectTrigger data-testid={`select-speaker-${index}-voice`}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {podcastVoices.map((voice) => (
                              <SelectItem key={voice.id} value={voice.id}>
                                {voice.name} - {voice.description}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Generate Button */}
            <Button 
              onClick={handleSubmit}
              disabled={createPodcastMutation.isPending}
              size="lg"
              className="w-full"
              data-testid="button-generate"
            >
              {createPodcastMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Creating Podcast...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 mr-2" />
                  Generate Podcast
                </>
              )}
            </Button>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Processing Status */}
            {isProcessing && progress && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Processing
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex justify-between items-center">
                    <span className="font-medium">{stageLabels[progress.stage]}</span>
                    <Badge variant="secondary">{progress.progress}%</Badge>
                  </div>
                  <Progress value={progress.progress} />
                  <p className="text-sm text-muted-foreground">{progress.message}</p>
                </CardContent>
              </Card>
            )}

            {/* Error State */}
            {hasError && (
              <Card className="border-destructive">
                <CardHeader>
                  <CardTitle className="text-destructive">Error</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-muted-foreground mb-4">
                    {podcast?.errorMessage || "An error occurred while generating your podcast"}
                  </p>
                  <Button onClick={handleReset} variant="outline" data-testid="button-try-again">
                    Try Again
                  </Button>
                </CardContent>
              </Card>
            )}

            {/* Completed State */}
            {isCompleted && podcast && (
              <Card>
                <CardHeader>
                  <CardTitle>{podcast.title}</CardTitle>
                  <CardDescription>
                    {podcast.scenes.length} scenes with {podcast.speakers.length} speakers
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Audio Player */}
                  <div className="flex items-center gap-4 p-4 bg-muted rounded-md">
                    <Button 
                      size="icon" 
                      variant="default"
                      onClick={togglePlayback}
                      data-testid="button-play"
                    >
                      {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    </Button>
                    <audio
                      ref={audioRef}
                      src={`/api/podcasts/${podcast.id}/audio`}
                      onEnded={() => setIsPlaying(false)}
                      onPause={() => setIsPlaying(false)}
                      onPlay={() => setIsPlaying(true)}
                    />
                    <span className="text-sm text-muted-foreground">
                      {isPlaying ? "Playing..." : "Click to play"}
                    </span>
                    <div className="ml-auto">
                      <a href={`/api/podcasts/${podcast.id}/download`}>
                        <Button variant="outline" data-testid="button-download">
                          <Download className="w-4 h-4 mr-2" />
                          Download MP3
                        </Button>
                      </a>
                    </div>
                  </div>

                  {/* Transcript */}
                  <div>
                    <h3 className="font-semibold mb-3">Transcript</h3>
                    <div className="space-y-2 max-h-96 overflow-y-auto">
                      {podcast.scenes.map((scene, index) => (
                        <div 
                          key={scene.id} 
                          className="p-3 rounded-md bg-muted/50"
                          data-testid={`scene-${index}`}
                        >
                          <span className="font-medium text-primary">{scene.speaker}:</span>{" "}
                          <span className="text-muted-foreground">{scene.text}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Create Another */}
                  <Button 
                    onClick={handleReset} 
                    variant="outline" 
                    className="w-full"
                    data-testid="button-create-another"
                  >
                    Create Another Podcast
                  </Button>
                </CardContent>
              </Card>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
