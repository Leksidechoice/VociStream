import pRetry from "p-retry";
import type { VoiceStyle } from "@shared/schema";
import { getSpeechifyApiKey } from "./settings";

const SPEECHIFY_API_URL = "https://api.sws.speechify.com/v1/audio/speech";

const voiceStyleMap: Record<VoiceStyle, { voiceId: string; speed: number }> = {
  neutral: { voiceId: "george", speed: 1.0 },
  documentary: { voiceId: "henry", speed: 0.95 },
  energetic: { voiceId: "mia", speed: 1.1 },
  calm: { voiceId: "oliver", speed: 0.9 },
};

const languageVoiceMap: Record<string, string> = {
  en: "george",
  es: "lucia",
  fr: "jean",
  de: "hans",
  it: "marco",
  pt: "maria",
  zh: "xiaoming",
  ja: "yuki",
  ko: "minji",
  ar: "ahmed",
  hi: "priya",
  ru: "ivan",
};

export async function generateSpeech(
  text: string,
  targetLanguage: string,
  voiceStyle: VoiceStyle
): Promise<Buffer> {
  const apiKey = getSpeechifyApiKey();

  if (!apiKey) {
    throw new Error("SPEECHIFY_API_KEY is not configured. Please add your Speechify API key in Settings or the Secrets tab.");
  }

  const styleConfig = voiceStyleMap[voiceStyle];
  const voiceId = languageVoiceMap[targetLanguage] || styleConfig.voiceId;

  try {
    const response = await pRetry(
      async () => {
        const res = await fetch(SPEECHIFY_API_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            input: text,
            voice_id: voiceId,
            audio_format: "mp3",
            model: "simba-english",
          }),
        });

        if (!res.ok) {
          const error = await res.text();
          if (res.status === 429) {
            throw new Error("Rate limit exceeded");
          }
          throw new Error(`Speechify API error: ${error}`);
        }

        const data = await res.json();
        
        if (data.audio_data) {
          return Buffer.from(data.audio_data, "base64");
        }
        
        throw new Error("No audio data in response");
      },
      {
        retries: 5,
        minTimeout: 2000,
        maxTimeout: 30000,
        factor: 2,
      }
    );

    return response;
  } catch (error) {
    console.error("Speech generation error:", error);
    throw error;
  }
}

export async function getAvailableVoices(): Promise<Array<{ id: string; name: string; language: string }>> {
  const apiKey = getSpeechifyApiKey();

  if (!apiKey) {
    return [];
  }

  try {
    const res = await fetch("https://api.sws.speechify.com/v1/voices", {
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
    });

    if (!res.ok) {
      return [];
    }

    const data = await res.json();
    return data.voices || [];
  } catch (error) {
    console.error("Error fetching voices:", error);
    return [];
  }
}
