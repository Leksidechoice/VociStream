import pRetry from "p-retry";

const OPENROUTER_API_URL = "https://openrouter.ai/api/v1/chat/completions";

function isRateLimitError(error: any): boolean {
  const errorMsg = error?.message || String(error);
  return (
    errorMsg.includes("429") ||
    errorMsg.includes("rate limit") ||
    errorMsg.toLowerCase().includes("quota")
  );
}

export async function translateText(
  text: string,
  sourceLanguage: string,
  targetLanguage: string
): Promise<string> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  
  if (!apiKey) {
    throw new Error("OPENROUTER_API_KEY is not configured. Please add your OpenRouter API key in the Secrets tab.");
  }

  try {
    const response = await pRetry(
      async () => {
        const res = await fetch(OPENROUTER_API_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
            "HTTP-Referer": "https://voiceover-ai.replit.app",
            "X-Title": "VoiceOver AI",
          },
          body: JSON.stringify({
            model: "qwen/qwen-2.5-72b-instruct",
            messages: [
              {
                role: "system",
                content: `You are a professional translator. Translate the following text from ${sourceLanguage || "the detected language"} to ${targetLanguage}. 
                
Focus on:
- Natural, flowing translation suitable for voice-over narration
- Maintain the original tone and style
- Adapt idioms and expressions appropriately for the target language
- Keep the same level of formality as the original

Return ONLY the translated text, no explanations or notes.`,
              },
              {
                role: "user",
                content: text,
              },
            ],
            temperature: 0.3,
            max_tokens: 4096,
          }),
        });

        if (!res.ok) {
          const error = await res.text();
          if (res.status === 429) {
            throw new Error("Rate limit exceeded");
          }
          throw new Error(`Translation API error: ${error}`);
        }

        const data = await res.json();
        return data.choices[0]?.message?.content || text;
      },
      {
        retries: 5,
        minTimeout: 2000,
        maxTimeout: 30000,
        factor: 2,
        onFailedAttempt: (error) => {
          if (!isRateLimitError(error)) {
            throw error;
          }
        },
      }
    );

    return response;
  } catch (error) {
    console.error("Translation error:", error);
    throw error;
  }
}

export async function detectLanguage(text: string): Promise<string> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  
  if (!apiKey) {
    return "en";
  }

  try {
    const res = await fetch(OPENROUTER_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "qwen/qwen-2.5-72b-instruct",
        messages: [
          {
            role: "system",
            content: "Detect the language of the following text. Return ONLY the ISO 639-1 language code (e.g., 'en', 'es', 'fr'). Nothing else.",
          },
          {
            role: "user",
            content: text.slice(0, 500),
          },
        ],
        temperature: 0,
        max_tokens: 10,
      }),
    });

    if (!res.ok) {
      return "en";
    }

    const data = await res.json();
    const langCode = data.choices[0]?.message?.content?.trim().toLowerCase();
    return langCode?.match(/^[a-z]{2}$/)?.[0] || "en";
  } catch (error) {
    console.error("Language detection error:", error);
    return "en";
  }
}
