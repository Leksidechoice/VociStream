import { GoogleGenAI } from "@google/genai";
import pLimit from "p-limit";
import pRetry from "p-retry";

const ai = new GoogleGenAI({
  apiKey: process.env.AI_INTEGRATIONS_GEMINI_API_KEY,
  httpOptions: {
    apiVersion: "",
    baseUrl: process.env.AI_INTEGRATIONS_GEMINI_BASE_URL,
  },
});

function isRateLimitError(error: any): boolean {
  const errorMsg = error?.message || String(error);
  return (
    errorMsg.includes("429") ||
    errorMsg.includes("RATELIMIT_EXCEEDED") ||
    errorMsg.toLowerCase().includes("quota") ||
    errorMsg.toLowerCase().includes("rate limit")
  );
}

export async function detectSubtitles(frameBase64: string): Promise<{
  hasSubtitles: boolean;
  subtitleRegions: Array<{ x: number; y: number; width: number; height: number }>;
}> {
  try {
    const response = await pRetry(
      async () => {
        try {
          const result = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: [
              {
                role: "user",
                parts: [
                  {
                    text: `Analyze this video frame for burned-in subtitles or text overlays at the bottom of the image.
                    
Return a JSON object with:
- hasSubtitles: boolean (true if text/subtitles are visible at the bottom 20% of the image)
- subtitleRegions: array of objects with x, y, width, height (as percentages 0-100) for each text region

Only detect text that appears to be subtitles (typically at the bottom, with consistent styling).
Do not detect logos, watermarks, or on-screen graphics.

Respond ONLY with valid JSON, no markdown.`,
                  },
                  {
                    inlineData: {
                      mimeType: "image/jpeg",
                      data: frameBase64,
                    },
                  },
                ],
              },
            ],
          });

          const text = result.text || "{}";
          const jsonMatch = text.match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            return JSON.parse(jsonMatch[0]);
          }
          return { hasSubtitles: false, subtitleRegions: [] };
        } catch (error: any) {
          if (isRateLimitError(error)) {
            throw error;
          }
          throw error;
        }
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
    console.error("Error detecting subtitles:", error);
    return { hasSubtitles: false, subtitleRegions: [] };
  }
}

export async function transcribeWithGemini(audioBase64: string): Promise<string> {
  try {
    const response = await pRetry(
      async () => {
        try {
          const result = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: [
              {
                role: "user",
                parts: [
                  {
                    text: "Transcribe the speech in this audio. Return only the transcribed text, no timestamps or speaker labels. If there's no speech, return an empty string.",
                  },
                  {
                    inlineData: {
                      mimeType: "audio/mp3",
                      data: audioBase64,
                    },
                  },
                ],
              },
            ],
          });

          return result.text || "";
        } catch (error: any) {
          if (isRateLimitError(error)) {
            throw error;
          }
          throw error;
        }
      },
      {
        retries: 7,
        minTimeout: 2000,
        maxTimeout: 60000,
        factor: 2,
      }
    );

    return response;
  } catch (error) {
    console.error("Error transcribing audio:", error);
    throw error;
  }
}
