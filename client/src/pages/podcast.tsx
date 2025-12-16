import { useState, useEffect, useRef } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { 
  Mic, 
  Users, 
  Play, 
  Pause, 
  Download, 
  Loader2, 
  Sparkles,
  FileText,
  MessageSquare,
  Volume2,
  AlertCircle,
  RefreshCw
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { podcastVoices, type PodcastProject, type PodcastStage } from "@shared/schema";

interface SpeechifyVoice {
  id: string;
  name: string;
  type: "shared" | "personal";
  gender: string;
}

const stageLabels: Record<PodcastStage, string> = {
  generating_script: "Generating Script",
  converting_speech: "Converting to Speech",
  assembling_audio: "Assembling Audio",
  exporting: "Finalizing",
};

const stageIcons: Record<PodcastStage, number> = {
  generating_script: 1,
  converting_speech: 2,
  assembling_audio: 3,
  exporting: 4,
};

const conversationStyles = [
  { value: "casual", label: "Casual", icon: "friendly" },
  { value: "informative", label: "Informative", icon: "educational" },
  { value: "humorous", label: "Humorous", icon: "witty" },
  { value: "professional", label: "Professional", icon: "formal" },
];

interface Speaker {
  name: string;
  voiceId: string;
}

const defaultVoices = podcastVoices.map(v => ({
  id: v.id,
  name: v.name,
  type: "shared" as const,
  gender: "unknown",
}));

export default function PodcastPage() {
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

  // Fetch available voices from Speechify
  const { data: voicesData, isLoading: voicesLoading, refetch: refetchVoices } = useQuery<{ voices: SpeechifyVoice[]; message?: string }>({
    queryKey: ["/api/voices"],
  });

  const availableVoices = voicesData?.voices?.length ? voicesData.voices : defaultVoices;
  const hasCustomVoices = availableVoices.some(v => v.type === "personal");

  // Query for active podcast
  const { data: podcast, refetch: refetchPodcast } = useQuery<PodcastProject>({
    queryKey: ["/api/podcasts", activePodcastId],
    enabled: !!activePodcastId,
  });

  // Update speakers when count changes
  useEffect(() => {
    const defaultVoiceIds = ["george", "mia", "henry"];
    if (speakerCount === 2 && speakers.length !== 2) {
      setSpeakers([
        { name: "Host", voiceId: defaultVoiceIds[0] },
        { name: "Guest", voiceId: defaultVoiceIds[1] },
      ]);
    } else if (speakerCount === 3 && speakers.length !== 3) {
      setSpeakers([
        { name: "Host", voiceId: defaultVoiceIds[0] },
        { name: "Guest 1", voiceId: defaultVoiceIds[1] },
        { name: "Guest 2", voiceId: defaultVoiceIds[2] },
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

  // Calculate overall progress
  const getOverallProgress = () => {
    if (!progress) return 0;
    const stageIndex = stageIcons[progress.stage] - 1;
    const stageWeight = 100 / 4;
    return (stageIndex * stageWeight) + (progress.progress / 100) * stageWeight;
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-3xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center w-14 h-14 bg-primary/10 rounded-full mb-4">
            <Mic className="w-7 h-7 text-primary" />
          </div>
          <h1 className="text-2xl font-bold mb-2">AI Podcast Generator</h1>
          <p className="text-sm text-muted-foreground">
            Create natural multi-speaker podcasts from topics or scripts
          </p>
        </div>

        {!activePodcastId ? (
          <div className="space-y-6">
            {/* Input Type Tabs */}
            <Tabs value={inputType} onValueChange={(v) => setInputType(v as "topic" | "script")} className="w-full">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="topic" data-testid="tab-topic" className="gap-2">
                  <Sparkles className="w-4 h-4" />
                  Generate from Topic
                </TabsTrigger>
                <TabsTrigger value="script" data-testid="tab-script" className="gap-2">
                  <FileText className="w-4 h-4" />
                  Use My Script
                </TabsTrigger>
              </TabsList>
              
              <TabsContent value="topic" className="mt-4">
                <div className="space-y-2">
                  <Label htmlFor="topic-input">What should your podcast be about?</Label>
                  <Input
                    id="topic-input"
                    placeholder="e.g., The future of AI, Climate change, Space exploration..."
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    className="h-12"
                    data-testid="input-topic"
                  />
                  <p className="text-xs text-muted-foreground">
                    AI will generate a natural conversation between your speakers
                  </p>
                </div>
              </TabsContent>
              
              <TabsContent value="script" className="mt-4">
                <div className="space-y-2">
                  <Label htmlFor="script-input">Paste your script</Label>
                  <Textarea
                    id="script-input"
                    placeholder="Paste your script here. Include speaker names like 'Host:' or 'Guest:' for better parsing..."
                    value={script}
                    onChange={(e) => setScript(e.target.value)}
                    className="min-h-[180px]"
                    data-testid="input-script"
                  />
                </div>
              </TabsContent>
            </Tabs>

            {/* Style Selection */}
            <div className="space-y-3">
              <Label>Conversation Style</Label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {conversationStyles.map((style) => (
                  <button
                    key={style.value}
                    onClick={() => setConversationStyle(style.value as any)}
                    className={`p-3 rounded-md border text-sm font-medium transition-colors ${
                      conversationStyle === style.value
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-card border-border hover-elevate"
                    }`}
                    data-testid={`style-${style.value}`}
                  >
                    {style.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Speakers Configuration */}
            <Card>
              <CardHeader className="pb-4">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Users className="w-4 h-4" />
                    Speakers & Voices
                  </CardTitle>
                  <div className="flex items-center gap-2">
                    <Button
                      variant={speakerCount === 2 ? "default" : "outline"}
                      size="sm"
                      onClick={() => setSpeakerCount(2)}
                      data-testid="btn-speakers-2"
                    >
                      2 Speakers
                    </Button>
                    <Button
                      variant={speakerCount === 3 ? "default" : "outline"}
                      size="sm"
                      onClick={() => setSpeakerCount(3)}
                      data-testid="btn-speakers-3"
                    >
                      3 Speakers
                    </Button>
                  </div>
                </div>
                {voicesData?.message && !voicesData.voices?.length && (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground mt-2">
                    <AlertCircle className="w-4 h-4" />
                    <span>{voicesData.message}</span>
                    <Button variant="ghost" size="sm" onClick={() => refetchVoices()}>
                      <RefreshCw className="w-3 h-3" />
                    </Button>
                  </div>
                )}
                {hasCustomVoices && (
                  <Badge variant="secondary" className="mt-2">
                    Custom voices available
                  </Badge>
                )}
              </CardHeader>
              <CardContent className="space-y-4">
                {speakers.map((speaker, index) => (
                  <div key={index} className="flex gap-3 items-start">
                    <div className="flex-1">
                      <Label className="text-xs mb-1.5 block text-muted-foreground">Name</Label>
                      <Input
                        value={speaker.name}
                        onChange={(e) => updateSpeaker(index, "name", e.target.value)}
                        placeholder="Speaker name"
                        data-testid={`input-speaker-${index}-name`}
                      />
                    </div>
                    <div className="flex-1">
                      <Label className="text-xs mb-1.5 block text-muted-foreground">Voice</Label>
                      <Select 
                        value={speaker.voiceId} 
                        onValueChange={(v) => updateSpeaker(index, "voiceId", v)}
                      >
                        <SelectTrigger data-testid={`select-speaker-${index}-voice`}>
                          <SelectValue placeholder="Select voice" />
                        </SelectTrigger>
                        <SelectContent>
                          {availableVoices.filter(v => v.type === "personal").length > 0 && (
                            <>
                              <div className="px-2 py-1.5 text-xs font-medium text-muted-foreground">
                                Your Custom Voices
                              </div>
                              {availableVoices.filter(v => v.type === "personal").map((voice) => (
                                <SelectItem key={voice.id} value={voice.id}>
                                  <div className="flex items-center gap-2">
                                    <Volume2 className="w-3 h-3" />
                                    {voice.name}
                                  </div>
                                </SelectItem>
                              ))}
                              <div className="px-2 py-1.5 text-xs font-medium text-muted-foreground mt-1">
                                Standard Voices
                              </div>
                            </>
                          )}
                          {availableVoices.filter(v => v.type !== "personal").map((voice) => (
                            <SelectItem key={voice.id} value={voice.id}>
                              {voice.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* Generate Button */}
            <Button 
              onClick={handleSubmit}
              disabled={createPodcastMutation.isPending}
              size="lg"
              className="w-full h-12"
              data-testid="button-generate"
            >
              {createPodcastMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Creating...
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
                <CardContent className="pt-6">
                  <div className="space-y-6">
                    {/* Stage Steps */}
                    <div className="flex justify-between">
                      {Object.entries(stageLabels).map(([key, label], index) => {
                        const currentIndex = progress ? stageIcons[progress.stage] : 0;
                        const isActive = stageIcons[key as PodcastStage] === currentIndex;
                        const isComplete = stageIcons[key as PodcastStage] < currentIndex;
                        
                        return (
                          <div key={key} className="flex flex-col items-center flex-1">
                            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
                              isComplete ? "bg-primary text-primary-foreground" :
                              isActive ? "bg-primary/20 text-primary border-2 border-primary" :
                              "bg-muted text-muted-foreground"
                            }`}>
                              {isComplete ? "✓" : index + 1}
                            </div>
                            <span className={`text-xs mt-2 text-center ${isActive ? "font-medium" : "text-muted-foreground"}`}>
                              {label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                    
                    <Progress value={getOverallProgress()} className="h-2" />
                    
                    <div className="text-center">
                      <p className="text-sm text-muted-foreground">{progress.message}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Error State */}
            {hasError && (
              <Card className="border-destructive/50">
                <CardContent className="pt-6">
                  <div className="flex items-start gap-3">
                    <AlertCircle className="w-5 h-5 text-destructive mt-0.5" />
                    <div className="flex-1">
                      <h3 className="font-medium mb-1">Generation Failed</h3>
                      <p className="text-sm text-muted-foreground mb-4">
                        {podcast?.errorMessage || "An error occurred while generating your podcast"}
                      </p>
                      <Button onClick={handleReset} variant="outline" data-testid="button-try-again">
                        Try Again
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Completed State */}
            {isCompleted && podcast && (
              <div className="space-y-6">
                {/* Audio Player Card */}
                <Card>
                  <CardContent className="pt-6">
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-4 flex-wrap">
                        <div>
                          <h2 className="font-semibold text-lg">{podcast.title}</h2>
                          <p className="text-sm text-muted-foreground">
                            {podcast.scenes.length} scenes
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <Button 
                            size="icon"
                            onClick={togglePlayback}
                            data-testid="button-play"
                          >
                            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                          </Button>
                          <a href={`/api/podcasts/${podcast.id}/download`}>
                            <Button variant="outline" data-testid="button-download">
                              <Download className="w-4 h-4 mr-2" />
                              Download
                            </Button>
                          </a>
                        </div>
                      </div>
                      
                      <audio
                        ref={audioRef}
                        src={`/api/podcasts/${podcast.id}/audio`}
                        onEnded={() => setIsPlaying(false)}
                        onPause={() => setIsPlaying(false)}
                        onPlay={() => setIsPlaying(true)}
                        controls
                        className="w-full"
                      />
                    </div>
                  </CardContent>
                </Card>

                {/* Transcript */}
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base flex items-center gap-2">
                      <MessageSquare className="w-4 h-4" />
                      Transcript
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3 max-h-[400px] overflow-y-auto">
                      {podcast.scenes.map((scene, index) => (
                        <div 
                          key={scene.id} 
                          className="flex gap-3"
                          data-testid={`scene-${index}`}
                        >
                          <Badge variant="outline" className="shrink-0 h-6">
                            {scene.speaker}
                          </Badge>
                          <p className="text-sm text-muted-foreground leading-relaxed">
                            {scene.text}
                          </p>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                {/* Create Another */}
                <Button 
                  onClick={handleReset} 
                  variant="outline" 
                  className="w-full"
                  data-testid="button-create-another"
                >
                  Create Another Podcast
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
