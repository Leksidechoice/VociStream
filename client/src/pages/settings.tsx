import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { ArrowLeft, Settings as SettingsIcon, Eye, EyeOff, Check, AlertCircle, Sparkles, Globe } from "lucide-react";
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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
  const [, setLocation] = useLocation();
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

  const { data: settings, isLoading } = useQuery<SettingsResponse>({
    queryKey: ["/api/settings"],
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
        description: "Your API settings have been updated successfully.",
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
    
    if (openrouterApiKey) {
      updates.openrouterApiKey = openrouterApiKey;
    }
    if (speechifyApiKey) {
      updates.speechifyApiKey = speechifyApiKey;
    }
    if (qwenApiKey) {
      updates.qwenApiKey = qwenApiKey;
    }
    if (groqApiKey) {
      updates.groqApiKey = groqApiKey;
    }
    
    saveSettingsMutation.mutate(updates);
    
    setOpenrouterApiKey("");
    setSpeechifyApiKey("");
    setQwenApiKey("");
    setGroqApiKey("");
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <Button
          variant="ghost"
          onClick={() => setLocation("/")}
          className="mb-6 gap-2"
          data-testid="button-back"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Home
        </Button>

        <div className="flex items-center gap-3 mb-8">
          <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
            <SettingsIcon className="w-6 h-6 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">API Settings</h1>
            <p className="text-muted-foreground">Configure your API keys for AI features</p>
          </div>
        </div>

        <div className="space-y-6">
          {/* Script Generation Provider */}
          <Card className="p-6">
            <div className="flex items-center gap-2 mb-4">
              <Sparkles className="w-5 h-5 text-primary" />
              <h2 className="text-lg font-semibold">Script Generation Provider</h2>
            </div>
            <p className="text-sm text-muted-foreground mb-4">
              Choose which AI provider to use for generating podcast scripts.
            </p>
            
            <RadioGroup
              value={scriptProvider}
              onValueChange={(value) => setScriptProvider(value as "gemini" | "groq")}
              className="space-y-4"
            >
              <div className="flex items-start gap-3 p-4 rounded-md border hover-elevate cursor-pointer">
                <RadioGroupItem value="gemini" id="gemini" data-testid="radio-gemini" />
                <div className="flex-1">
                  <Label htmlFor="gemini" className="font-medium cursor-pointer">Gemini (Default)</Label>
                  <p className="text-sm text-muted-foreground mt-1">
                    Google's Gemini 2.0 Flash model. Fast and reliable script generation.
                  </p>
                </div>
                <Check className="w-5 h-5 text-green-500 flex-shrink-0" />
              </div>
              
              <div className="flex items-start gap-3 p-4 rounded-md border hover-elevate cursor-pointer">
                <RadioGroupItem value="groq" id="groq" data-testid="radio-groq" />
                <div className="flex-1">
                  <Label htmlFor="groq" className="font-medium cursor-pointer">Groq (Llama)</Label>
                  <p className="text-sm text-muted-foreground mt-1">
                    Ultra-fast inference with Llama models via Groq's LPU technology.
                  </p>
                </div>
                {settings?.hasGroqKey && (
                  <Check className="w-5 h-5 text-green-500 flex-shrink-0" />
                )}
              </div>
            </RadioGroup>
          </Card>

          {/* Groq Settings */}
          {scriptProvider === "groq" && (
            <Card className="p-6">
              <h2 className="text-lg font-semibold mb-4">Groq Settings</h2>
              <p className="text-sm text-muted-foreground mb-4">
                Get your API key from <a href="https://console.groq.com/keys" target="_blank" rel="noopener noreferrer" className="text-primary underline">console.groq.com/keys</a>
              </p>
              
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="groq-model">Model</Label>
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
                  <Label htmlFor="groq-key">API Key</Label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Input
                        id="groq-key"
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
                  </div>
                  {settings?.hasGroqKey && (
                    <p className="text-sm text-green-600 flex items-center gap-1">
                      <Check className="w-4 h-4" /> Key configured (showing masked value)
                    </p>
                  )}
                </div>
              </div>
            </Card>
          )}

          {/* Translation Provider */}
          <Card className="p-6">
            <div className="flex items-center gap-2 mb-4">
              <Globe className="w-5 h-5 text-primary" />
              <h2 className="text-lg font-semibold">Translation Provider</h2>
            </div>
            <p className="text-sm text-muted-foreground mb-4">
              Choose which AI provider to use for translating video narration.
            </p>
            
            <RadioGroup
              value={translationProvider}
              onValueChange={(value) => setTranslationProvider(value as "openrouter" | "qwen")}
              className="space-y-4"
            >
              <div className="flex items-start gap-3 p-4 rounded-md border hover-elevate cursor-pointer">
                <RadioGroupItem value="openrouter" id="openrouter" data-testid="radio-openrouter" />
                <div className="flex-1">
                  <Label htmlFor="openrouter" className="font-medium cursor-pointer">OpenRouter</Label>
                  <p className="text-sm text-muted-foreground mt-1">
                    Access multiple AI models including Qwen 2.5 72B through OpenRouter's unified API.
                  </p>
                </div>
                {settings?.hasOpenrouterKey && (
                  <Check className="w-5 h-5 text-green-500 flex-shrink-0" />
                )}
              </div>
              
              <div className="flex items-start gap-3 p-4 rounded-md border hover-elevate cursor-pointer">
                <RadioGroupItem value="qwen" id="qwen" data-testid="radio-qwen" />
                <div className="flex-1">
                  <Label htmlFor="qwen" className="font-medium cursor-pointer">Alibaba Cloud DashScope (Qwen VL)</Label>
                  <p className="text-sm text-muted-foreground mt-1">
                    Direct access to Qwen VL models via Alibaba Cloud Model Studio.
                  </p>
                </div>
                {settings?.hasQwenKey && (
                  <Check className="w-5 h-5 text-green-500 flex-shrink-0" />
                )}
              </div>
            </RadioGroup>
          </Card>

          {translationProvider === "openrouter" && (
            <Card className="p-6">
              <h2 className="text-lg font-semibold mb-4">OpenRouter API Key</h2>
              <p className="text-sm text-muted-foreground mb-4">
                Get your API key from <a href="https://openrouter.ai/keys" target="_blank" rel="noopener noreferrer" className="text-primary underline">openrouter.ai/keys</a>
              </p>
              
              <div className="space-y-2">
                <Label htmlFor="openrouter-key">API Key</Label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Input
                      id="openrouter-key"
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
                </div>
                {settings?.hasOpenrouterKey && (
                  <p className="text-sm text-green-600 flex items-center gap-1">
                    <Check className="w-4 h-4" /> Key configured (showing masked value)
                  </p>
                )}
              </div>
            </Card>
          )}

          {translationProvider === "qwen" && (
            <Card className="p-6">
              <h2 className="text-lg font-semibold mb-4">Alibaba Cloud DashScope Settings</h2>
              <p className="text-sm text-muted-foreground mb-4">
                Configure your Qwen VL access via Alibaba Cloud Model Studio.
              </p>
              
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="qwen-base-url">Base URL</Label>
                  <Select value={qwenBaseUrl} onValueChange={setQwenBaseUrl}>
                    <SelectTrigger data-testid="select-qwen-base-url">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="https://dashscope-intl.aliyuncs.com/compatible-mode/v1">
                        International (dashscope-intl.aliyuncs.com)
                      </SelectItem>
                      <SelectItem value="https://dashscope.aliyuncs.com/compatible-mode/v1">
                        China Beijing (dashscope.aliyuncs.com)
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="qwen-model">Model</Label>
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
                  <Label htmlFor="qwen-key">DashScope API Key</Label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Input
                        id="qwen-key"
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
                  {settings?.hasQwenKey && (
                    <p className="text-sm text-green-600 flex items-center gap-1">
                      <Check className="w-4 h-4" /> Key configured (showing masked value)
                    </p>
                  )}
                </div>
              </div>
            </Card>
          )}

          <Card className="p-6">
            <h2 className="text-lg font-semibold mb-4">Speechify API Key</h2>
            <p className="text-sm text-muted-foreground mb-4">
              Required for generating AI voice-overs. Get your API key from <a href="https://console.sws.speechify.com/" target="_blank" rel="noopener noreferrer" className="text-primary underline">Speechify Console</a>
            </p>
            
            <div className="space-y-2">
              <Label htmlFor="speechify-key">API Key</Label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Input
                    id="speechify-key"
                    type={showSpeechifyKey ? "text" : "password"}
                    placeholder={settings?.speechifyApiKey || "Enter your Speechify API key"}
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
              </div>
              {settings?.hasSpeechifyKey && (
                <p className="text-sm text-green-600 flex items-center gap-1">
                  <Check className="w-4 h-4" /> Key configured (showing masked value)
                </p>
              )}
            </div>
          </Card>

          <Card className="p-6 border-amber-200 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-950/20">
            <div className="flex gap-3">
              <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
              <div>
                <h3 className="font-medium text-amber-800 dark:text-amber-200">Security Note</h3>
                <p className="text-sm text-amber-700 dark:text-amber-300 mt-1">
                  API keys are stored securely on the server and are never exposed to the browser. 
                  You can also configure these keys as environment secrets in the Secrets tab for production use.
                </p>
              </div>
            </div>
          </Card>

          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={() => setLocation("/")} data-testid="button-cancel">
              Cancel
            </Button>
            <Button 
              onClick={handleSave} 
              disabled={saveSettingsMutation.isPending}
              data-testid="button-save-settings"
            >
              {saveSettingsMutation.isPending ? "Saving..." : "Save Settings"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
