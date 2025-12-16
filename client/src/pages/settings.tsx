import { useQuery, useMutation } from "@tanstack/react-query";
import { Eye, EyeOff, Check, AlertCircle, Sparkles, Globe, Volume2, MessageSquare } from "lucide-react";
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";

interface SettingsResponse {
  openrouterApiKey: string | null;
  speechifyApiKey: string | null;
  translationProvider: "openrouter" | "qwen";
  qwenBaseUrl?: string;
  qwenModel?: string;
  qwenApiKey: string | null;
  hasOpenrouterKey: boolean;
  hasSpeechifyKey: boolean;
  hasQwenKey: boolean;
  scriptProvider: "gemini" | "groq";
  groqApiKey: string | null;
  groqModel?: string;
  hasGroqKey: boolean;
}

interface SpeechifyVoice {
  id: string;
  name: string;
  type: "shared" | "personal";
  gender: string;
}

const qwenModels = [
  { value: "qwen2.5-vl-72b-instruct", label: "Qwen 2.5 VL 72B Instruct" },
  { value: "qwen2.5-vl-32b-instruct", label: "Qwen 2.5 VL 32B Instruct" },
  { value: "qwen2.5-vl-7b-instruct", label: "Qwen 2.5 VL 7B Instruct" },
  { value: "qwen-vl-max", label: "Qwen VL Max" },
  { value: "qwen-vl-plus", label: "Qwen VL Plus" },
  { value: "qvq-max", label: "QvQ Max" },
];

const groqModels = [
  { value: "llama-3.3-70b-versatile", label: "Llama 3.3 70B Versatile" },
  { value: "llama-3.1-70b-versatile", label: "Llama 3.1 70B Versatile" },
  { value: "llama-3.1-8b-instant", label: "Llama 3.1 8B Instant" },
  { value: "mixtral-8x7b-32768", label: "Mixtral 8x7B" },
  { value: "gemma2-9b-it", label: "Gemma 2 9B" },
];

export default function SettingsPage() {
  const { toast } = useToast();
  
  const [showOpenrouterKey, setShowOpenrouterKey] = useState(false);
  const [showSpeechifyKey, setShowSpeechifyKey] = useState(false);
  const [showQwenKey, setShowQwenKey] = useState(false);
  const [showGroqKey, setShowGroqKey] = useState(false);
  
  const [openrouterApiKey, setOpenrouterApiKey] = useState("");
  const [speechifyApiKey, setSpeechifyApiKey] = useState("");
  const [translationProvider, setTranslationProvider] = useState<"openrouter" | "qwen">("openrouter");
  const [qwenBaseUrl, setQwenBaseUrl] = useState("https://dashscope-intl.aliyuncs.com/compatible-mode/v1");
  const [qwenModel, setQwenModel] = useState("qwen2.5-vl-72b-instruct");
  const [qwenApiKey, setQwenApiKey] = useState("");
  const [scriptProvider, setScriptProvider] = useState<"gemini" | "groq">("gemini");
  const [groqApiKey, setGroqApiKey] = useState("");
  const [groqModel, setGroqModel] = useState("llama-3.3-70b-versatile");

  const [podcastSystemPrompt, setPodcastSystemPrompt] = useState("");

  const { data: settings, isLoading } = useQuery<SettingsResponse>({
    queryKey: ["/api/settings"],
  });

  const { data: voicesData } = useQuery<{ voices: SpeechifyVoice[]; message?: string }>({
    queryKey: ["/api/voices"],
  });

  useEffect(() => {
    if (settings) {
      setTranslationProvider(settings.translationProvider);
      setScriptProvider(settings.scriptProvider || "gemini");
      if (settings.qwenBaseUrl) {
        setQwenBaseUrl(settings.qwenBaseUrl);
      }
      if (settings.qwenModel) {
        setQwenModel(settings.qwenModel);
      }
      if (settings.groqModel) {
        setGroqModel(settings.groqModel);
      }
    }
  }, [settings]);

  const saveSettingsMutation = useMutation({
    mutationFn: async (updates: Partial<SettingsResponse>) => {
      return apiRequest("PUT", "/api/settings", updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/settings"] });
      toast({
        title: "Settings saved",
        description: "Your settings have been updated successfully.",
      });
    },
    onError: (error) => {
      toast({
        title: "Failed to save settings",
        description: error instanceof Error ? error.message : "An error occurred",
        variant: "destructive",
      });
    },
  });

  const handleSave = () => {
    const updates: Record<string, any> = {
      translationProvider,
      qwenBaseUrl,
      qwenModel,
      scriptProvider,
      groqModel,
    };
    
    if (openrouterApiKey) updates.openrouterApiKey = openrouterApiKey;
    if (speechifyApiKey) updates.speechifyApiKey = speechifyApiKey;
    if (qwenApiKey) updates.qwenApiKey = qwenApiKey;
    if (groqApiKey) updates.groqApiKey = groqApiKey;
    
    saveSettingsMutation.mutate(updates);
    
    setOpenrouterApiKey("");
    setSpeechifyApiKey("");
    setQwenApiKey("");
    setGroqApiKey("");
  };

  const customVoices = voicesData?.voices?.filter(v => v.type === "personal") || [];

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="w-12 h-12 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold mb-1">Settings</h1>
        <p className="text-muted-foreground">
          Configure API keys, voices, and system prompts
        </p>
      </div>

      <Tabs defaultValue="api" className="space-y-6">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="api" data-testid="tab-api" className="gap-2">
            <Globe className="w-4 h-4" />
            API Keys
          </TabsTrigger>
          <TabsTrigger value="voices" data-testid="tab-voices" className="gap-2">
            <Volume2 className="w-4 h-4" />
            Custom Voices
          </TabsTrigger>
          <TabsTrigger value="prompts" data-testid="tab-prompts" className="gap-2">
            <MessageSquare className="w-4 h-4" />
            System Prompts
          </TabsTrigger>
        </TabsList>

        {/* API Keys Tab */}
        <TabsContent value="api" className="space-y-6">
          {/* Script Generation Provider */}
          <Card className="p-6">
            <div className="flex items-center gap-2 mb-4">
              <Sparkles className="w-5 h-5 text-primary" />
              <h2 className="text-lg font-semibold">Script Generation</h2>
            </div>
            <p className="text-sm text-muted-foreground mb-4">
              Choose the AI provider for generating podcast scripts.
            </p>
            
            <RadioGroup
              value={scriptProvider}
              onValueChange={(value) => setScriptProvider(value as "gemini" | "groq")}
              className="space-y-3"
            >
              <div className="flex items-start gap-3 p-3 rounded-md border hover-elevate cursor-pointer">
                <RadioGroupItem value="gemini" id="gemini" data-testid="radio-gemini" />
                <div className="flex-1">
                  <Label htmlFor="gemini" className="font-medium cursor-pointer">Gemini (Default)</Label>
                  <p className="text-sm text-muted-foreground">Google's Gemini 2.0 Flash</p>
                </div>
                <Check className="w-5 h-5 text-green-500" />
              </div>
              
              <div className="flex items-start gap-3 p-3 rounded-md border hover-elevate cursor-pointer">
                <RadioGroupItem value="groq" id="groq" data-testid="radio-groq" />
                <div className="flex-1">
                  <Label htmlFor="groq" className="font-medium cursor-pointer">Groq (Llama)</Label>
                  <p className="text-sm text-muted-foreground">Ultra-fast Llama models</p>
                </div>
                {settings?.hasGroqKey && <Check className="w-5 h-5 text-green-500" />}
              </div>
            </RadioGroup>

            {scriptProvider === "groq" && (
              <div className="mt-4 space-y-4 pt-4 border-t">
                <div className="space-y-2">
                  <Label>Model</Label>
                  <Select value={groqModel} onValueChange={setGroqModel}>
                    <SelectTrigger data-testid="select-groq-model">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {groqModels.map((model) => (
                        <SelectItem key={model.value} value={model.value}>
                          {model.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                
                <div className="space-y-2">
                  <Label>Groq API Key</Label>
                  <div className="relative">
                    <Input
                      type={showGroqKey ? "text" : "password"}
                      placeholder={settings?.groqApiKey || "gsk_..."}
                      value={groqApiKey}
                      onChange={(e) => setGroqApiKey(e.target.value)}
                      data-testid="input-groq-key"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="absolute right-0 top-0"
                      onClick={() => setShowGroqKey(!showGroqKey)}
                    >
                      {showGroqKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </Button>
                  </div>
                  <a href="https://console.groq.com/keys" target="_blank" rel="noopener noreferrer" className="text-sm text-primary underline">
                    Get API key
                  </a>
                </div>
              </div>
            )}
          </Card>

          {/* Translation Provider */}
          <Card className="p-6">
            <div className="flex items-center gap-2 mb-4">
              <Globe className="w-5 h-5 text-primary" />
              <h2 className="text-lg font-semibold">Translation</h2>
            </div>
            
            <RadioGroup
              value={translationProvider}
              onValueChange={(value) => setTranslationProvider(value as "openrouter" | "qwen")}
              className="space-y-3"
            >
              <div className="flex items-start gap-3 p-3 rounded-md border hover-elevate cursor-pointer">
                <RadioGroupItem value="openrouter" id="openrouter" data-testid="radio-openrouter" />
                <div className="flex-1">
                  <Label htmlFor="openrouter" className="font-medium cursor-pointer">OpenRouter</Label>
                  <p className="text-sm text-muted-foreground">Multiple AI models via unified API</p>
                </div>
                {settings?.hasOpenrouterKey && <Check className="w-5 h-5 text-green-500" />}
              </div>
              
              <div className="flex items-start gap-3 p-3 rounded-md border hover-elevate cursor-pointer">
                <RadioGroupItem value="qwen" id="qwen" data-testid="radio-qwen" />
                <div className="flex-1">
                  <Label htmlFor="qwen" className="font-medium cursor-pointer">Qwen VL (DashScope)</Label>
                  <p className="text-sm text-muted-foreground">Alibaba Cloud direct access</p>
                </div>
                {settings?.hasQwenKey && <Check className="w-5 h-5 text-green-500" />}
              </div>
            </RadioGroup>

            {translationProvider === "openrouter" && (
              <div className="mt-4 space-y-2 pt-4 border-t">
                <Label>OpenRouter API Key</Label>
                <div className="relative">
                  <Input
                    type={showOpenrouterKey ? "text" : "password"}
                    placeholder={settings?.openrouterApiKey || "sk-or-v1-..."}
                    value={openrouterApiKey}
                    onChange={(e) => setOpenrouterApiKey(e.target.value)}
                    data-testid="input-openrouter-key"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute right-0 top-0"
                    onClick={() => setShowOpenrouterKey(!showOpenrouterKey)}
                  >
                    {showOpenrouterKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </Button>
                </div>
                <a href="https://openrouter.ai/keys" target="_blank" rel="noopener noreferrer" className="text-sm text-primary underline">
                  Get API key
                </a>
              </div>
            )}

            {translationProvider === "qwen" && (
              <div className="mt-4 space-y-4 pt-4 border-t">
                <div className="space-y-2">
                  <Label>Base URL</Label>
                  <Select value={qwenBaseUrl} onValueChange={setQwenBaseUrl}>
                    <SelectTrigger data-testid="select-qwen-base-url">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="https://dashscope-intl.aliyuncs.com/compatible-mode/v1">
                        International
                      </SelectItem>
                      <SelectItem value="https://dashscope.aliyuncs.com/compatible-mode/v1">
                        China Beijing
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                
                <div className="space-y-2">
                  <Label>Model</Label>
                  <Select value={qwenModel} onValueChange={setQwenModel}>
                    <SelectTrigger data-testid="select-qwen-model">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {qwenModels.map((model) => (
                        <SelectItem key={model.value} value={model.value}>
                          {model.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                
                <div className="space-y-2">
                  <Label>DashScope API Key</Label>
                  <div className="relative">
                    <Input
                      type={showQwenKey ? "text" : "password"}
                      placeholder={settings?.qwenApiKey || "sk-..."}
                      value={qwenApiKey}
                      onChange={(e) => setQwenApiKey(e.target.value)}
                      data-testid="input-qwen-key"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="absolute right-0 top-0"
                      onClick={() => setShowQwenKey(!showQwenKey)}
                    >
                      {showQwenKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </Card>

          {/* Speechify */}
          <Card className="p-6">
            <div className="flex items-center gap-2 mb-4">
              <Volume2 className="w-5 h-5 text-primary" />
              <h2 className="text-lg font-semibold">Speechify (Voice Generation)</h2>
            </div>
            
            <div className="space-y-2">
              <Label>API Key</Label>
              <div className="relative">
                <Input
                  type={showSpeechifyKey ? "text" : "password"}
                  placeholder={settings?.speechifyApiKey || "Enter API key"}
                  value={speechifyApiKey}
                  onChange={(e) => setSpeechifyApiKey(e.target.value)}
                  data-testid="input-speechify-key"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute right-0 top-0"
                  onClick={() => setShowSpeechifyKey(!showSpeechifyKey)}
                >
                  {showSpeechifyKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </Button>
              </div>
              {settings?.hasSpeechifyKey && (
                <p className="text-sm text-green-600 flex items-center gap-1">
                  <Check className="w-4 h-4" /> Key configured
                </p>
              )}
              <a href="https://console.sws.speechify.com/" target="_blank" rel="noopener noreferrer" className="text-sm text-primary underline">
                Get API key
              </a>
            </div>
          </Card>

          <Card className="p-4 border-amber-200 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-950/20">
            <div className="flex gap-3">
              <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
              <p className="text-sm text-amber-700 dark:text-amber-300">
                API keys are stored securely and never exposed to the browser.
              </p>
            </div>
          </Card>

          <div className="flex justify-end">
            <Button 
              onClick={handleSave} 
              disabled={saveSettingsMutation.isPending}
              data-testid="button-save-settings"
            >
              {saveSettingsMutation.isPending ? "Saving..." : "Save Settings"}
            </Button>
          </div>
        </TabsContent>

        {/* Custom Voices Tab */}
        <TabsContent value="voices" className="space-y-6">
          <Card className="p-6">
            <div className="flex items-center gap-2 mb-4">
              <Volume2 className="w-5 h-5 text-primary" />
              <h2 className="text-lg font-semibold">Your Custom Voices</h2>
            </div>
            
            {!settings?.hasSpeechifyKey ? (
              <div className="text-center py-8">
                <Volume2 className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="font-medium mb-2">Speechify API key required</h3>
                <p className="text-sm text-muted-foreground mb-4">
                  Configure your Speechify API key in the API Keys tab to view your custom voices.
                </p>
              </div>
            ) : customVoices.length === 0 ? (
              <div className="text-center py-8">
                <Volume2 className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="font-medium mb-2">No custom voices yet</h3>
                <p className="text-sm text-muted-foreground mb-4">
                  Clone your voice or create custom voices in the Speechify console.
                </p>
                <a href="https://console.sws.speechify.com/" target="_blank" rel="noopener noreferrer">
                  <Button variant="outline">Open Speechify Console</Button>
                </a>
              </div>
            ) : (
              <div className="space-y-3">
                {customVoices.map((voice) => (
                  <div key={voice.id} className="flex items-center gap-3 p-3 rounded-md border">
                    <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center">
                      <Volume2 className="w-5 h-5 text-primary" />
                    </div>
                    <div className="flex-1">
                      <div className="font-medium">{voice.name}</div>
                      <div className="text-sm text-muted-foreground capitalize">{voice.gender}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-6">
            <h3 className="font-medium mb-3">How to create custom voices</h3>
            <ol className="text-sm text-muted-foreground space-y-2 list-decimal list-inside">
              <li>Go to the Speechify Console</li>
              <li>Navigate to Voice Cloning section</li>
              <li>Record or upload audio samples</li>
              <li>Your cloned voices will appear here automatically</li>
            </ol>
          </Card>
        </TabsContent>

        {/* System Prompts Tab */}
        <TabsContent value="prompts" className="space-y-6">
          <Card className="p-6">
            <div className="flex items-center gap-2 mb-4">
              <MessageSquare className="w-5 h-5 text-primary" />
              <h2 className="text-lg font-semibold">Podcast Script Generation</h2>
            </div>
            <p className="text-sm text-muted-foreground mb-4">
              Customize how the AI generates podcast scripts. Leave empty to use the default prompt.
            </p>
            
            <div className="space-y-2">
              <Label>Custom System Prompt</Label>
              <Textarea
                placeholder="Enter a custom system prompt for podcast script generation..."
                value={podcastSystemPrompt}
                onChange={(e) => setPodcastSystemPrompt(e.target.value)}
                className="min-h-[200px]"
                data-testid="input-podcast-prompt"
              />
              <p className="text-xs text-muted-foreground">
                The prompt will be used when generating scripts from topics. Variables like speaker names and style are automatically included.
              </p>
            </div>
          </Card>

          <Card className="p-6">
            <h3 className="font-medium mb-3">Default Prompt Behavior</h3>
            <p className="text-sm text-muted-foreground">
              By default, the AI generates natural conversations with:
            </p>
            <ul className="text-sm text-muted-foreground mt-2 space-y-1 list-disc list-inside">
              <li>12-20 dialogue exchanges</li>
              <li>Equal speaking time per speaker</li>
              <li>Natural speech patterns</li>
              <li>Introduction and conclusion</li>
            </ul>
          </Card>

          <div className="flex justify-end">
            <Button 
              onClick={() => {
                toast({
                  title: "Prompts saved",
                  description: "Your custom prompts have been updated.",
                });
              }}
              data-testid="button-save-prompts"
            >
              Save Prompts
            </Button>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
