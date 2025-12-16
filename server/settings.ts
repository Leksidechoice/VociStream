import crypto from "crypto";

export interface CustomVoice {
  id: string;
  voiceId: string;
  name: string;
}

export interface AppSettings {
  openrouterApiKey?: string;
  speechifyApiKey?: string;
  translationProvider: "openrouter" | "qwen";
  qwenBaseUrl?: string;
  qwenModel?: string;
  qwenApiKey?: string;
  scriptProvider: "gemini" | "groq";
  groqApiKey?: string;
  groqModel?: string;
  customVoices: CustomVoice[];
}

const ENCRYPTION_KEY = process.env.CONFIG_SECRET || crypto.randomBytes(32).toString("hex").slice(0, 32);
const ALGORITHM = "aes-256-cbc";

let settings: AppSettings = {
  translationProvider: "openrouter",
  qwenBaseUrl: "https://dashscope-intl.aliyuncs.com/compatible-mode/v1",
  qwenModel: "qwen2.5-vl-72b-instruct",
  scriptProvider: "gemini",
  groqModel: "llama-3.3-70b-versatile",
  customVoices: [],
};

function encrypt(text: string): string {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(ALGORITHM, Buffer.from(ENCRYPTION_KEY.padEnd(32, "0").slice(0, 32)), iv);
  let encrypted = cipher.update(text, "utf8", "hex");
  encrypted += cipher.final("hex");
  return iv.toString("hex") + ":" + encrypted;
}

function decrypt(text: string): string {
  try {
    const [ivHex, encryptedText] = text.split(":");
    if (!ivHex || !encryptedText) return text;
    const iv = Buffer.from(ivHex, "hex");
    const decipher = crypto.createDecipheriv(ALGORITHM, Buffer.from(ENCRYPTION_KEY.padEnd(32, "0").slice(0, 32)), iv);
    let decrypted = decipher.update(encryptedText, "hex", "utf8");
    decrypted += decipher.final("utf8");
    return decrypted;
  } catch {
    return text;
  }
}

function maskApiKey(key: string | undefined): string | null {
  if (!key) return null;
  if (key.length <= 8) return "****";
  return "****" + key.slice(-4);
}

export function getSettings(): AppSettings {
  return settings;
}

export function getMaskedSettings() {
  return {
    openrouterApiKey: maskApiKey(settings.openrouterApiKey),
    speechifyApiKey: maskApiKey(settings.speechifyApiKey),
    translationProvider: settings.translationProvider,
    qwenBaseUrl: settings.qwenBaseUrl,
    qwenModel: settings.qwenModel,
    qwenApiKey: maskApiKey(settings.qwenApiKey),
    hasOpenrouterKey: !!settings.openrouterApiKey || !!process.env.OPENROUTER_API_KEY,
    hasSpeechifyKey: !!settings.speechifyApiKey || !!process.env.SPEECHIFY_API_KEY,
    hasQwenKey: !!settings.qwenApiKey,
    scriptProvider: settings.scriptProvider,
    groqApiKey: maskApiKey(settings.groqApiKey),
    groqModel: settings.groqModel,
    hasGroqKey: !!settings.groqApiKey || !!process.env.GROQ_API_KEY,
  };
}

export function updateSettings(updates: Partial<AppSettings>): void {
  if (updates.openrouterApiKey !== undefined) {
    settings.openrouterApiKey = updates.openrouterApiKey || undefined;
  }
  if (updates.speechifyApiKey !== undefined) {
    settings.speechifyApiKey = updates.speechifyApiKey || undefined;
  }
  if (updates.translationProvider !== undefined) {
    settings.translationProvider = updates.translationProvider;
  }
  if (updates.qwenBaseUrl !== undefined) {
    settings.qwenBaseUrl = updates.qwenBaseUrl || undefined;
  }
  if (updates.qwenModel !== undefined) {
    settings.qwenModel = updates.qwenModel || undefined;
  }
  if (updates.qwenApiKey !== undefined) {
    settings.qwenApiKey = updates.qwenApiKey || undefined;
  }
  if (updates.scriptProvider !== undefined) {
    settings.scriptProvider = updates.scriptProvider;
  }
  if (updates.groqApiKey !== undefined) {
    settings.groqApiKey = updates.groqApiKey || undefined;
  }
  if (updates.groqModel !== undefined) {
    settings.groqModel = updates.groqModel || undefined;
  }
}

export function getOpenRouterApiKey(): string | undefined {
  return settings.openrouterApiKey || process.env.OPENROUTER_API_KEY;
}

export function getSpeechifyApiKey(): string | undefined {
  return settings.speechifyApiKey || process.env.SPEECHIFY_API_KEY;
}

export function getQwenConfig() {
  return {
    apiKey: settings.qwenApiKey,
    baseUrl: settings.qwenBaseUrl || "https://dashscope-intl.aliyuncs.com/compatible-mode/v1",
    model: settings.qwenModel || "qwen2.5-vl-72b-instruct",
  };
}

export function getTranslationProvider(): "openrouter" | "qwen" {
  return settings.translationProvider;
}

export function getScriptProvider(): "gemini" | "groq" {
  return settings.scriptProvider;
}

export function getGroqConfig() {
  return {
    apiKey: settings.groqApiKey || process.env.GROQ_API_KEY,
    model: settings.groqModel || "llama-3.3-70b-versatile",
  };
}

export function getCustomVoices(): CustomVoice[] {
  return settings.customVoices || [];
}

export function addCustomVoice(voiceId: string, name: string): CustomVoice {
  const id = crypto.randomUUID();
  const voice: CustomVoice = { id, voiceId, name };
  settings.customVoices.push(voice);
  return voice;
}

export function removeCustomVoice(id: string): boolean {
  const index = settings.customVoices.findIndex(v => v.id === id);
  if (index !== -1) {
    settings.customVoices.splice(index, 1);
    return true;
  }
  return false;
}
