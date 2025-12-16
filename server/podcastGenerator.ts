import { GoogleGenAI } from "@google/genai";
import type { PodcastScene, PodcastSpeaker } from "@shared/schema";
import { getScriptProvider, getGroqConfig } from "./settings";

const ai = new GoogleGenAI({
  apiKey: process.env.AI_INTEGRATIONS_GEMINI_API_KEY || "",
  httpOptions: {
    baseUrl: process.env.AI_INTEGRATIONS_GEMINI_BASE_URL || "https://generativelanguage.googleapis.com",
  },
});

interface ScriptGenerationResult {
  unique_title: string;
  scenes: PodcastScene[];
}

function buildScriptPrompt(
  topic: string,
  speakers: PodcastSpeaker[],
  conversationStyle: "casual" | "informative" | "humorous" | "professional"
): string {
  const speakerNames = speakers.map(s => s.name).join(", ");
  const speakerCount = speakers.length;

  const styleDescriptions: Record<string, string> = {
    casual: "friendly and relaxed, like friends chatting",
    informative: "educational and fact-based, like a documentary",
    humorous: "witty and entertaining with jokes",
    professional: "formal and authoritative, like news anchors",
  };

  return `You are a podcast script generator. Create a natural dialogue between ${speakerCount} speakers (${speakerNames}) on the topic: "${topic}".

STYLE: ${styleDescriptions[conversationStyle]}

RULES:
1. Generate 12-20 exchanges (dialogue turns)
2. Each speaker should have roughly equal speaking time
3. The conversation should flow naturally with questions, responses, and reactions
4. Include natural speech patterns like brief pauses or emphasis markers
5. Keep individual lines concise (1-3 sentences each)
6. Start with an introduction and end with a conclusion/sign-off
7. Output ONLY valid JSON with no additional text or markdown

OUTPUT FORMAT (strict JSON only):
{
  "unique_title": "snake_case_title_describing_topic",
  "scenes": [
    {"id": "1", "speaker": "${speakers[0]?.name || 'Host1'}", "text": "Opening line..."},
    {"id": "2", "speaker": "${speakers[1]?.name || 'Host2'}", "text": "Response..."}
  ]
}`;
}

function buildParsePrompt(script: string, speakers: PodcastSpeaker[]): string {
  const speakerNames = speakers.map(s => s.name).join(", ");

  return `You are a script parser. Convert the following script into a structured podcast format.

SPEAKERS: ${speakerNames}

SCRIPT:
${script}

RULES:
1. Identify dialogue lines and assign them to the appropriate speakers
2. If speaker names aren't clear, alternate between speakers
3. Split long monologues into shorter, natural exchanges
4. Output ONLY valid JSON with no additional text or markdown

OUTPUT FORMAT (strict JSON only):
{
  "unique_title": "snake_case_title",
  "scenes": [
    {"id": "1", "speaker": "SpeakerName", "text": "Line of dialogue..."},
    {"id": "2", "speaker": "SpeakerName", "text": "Response..."}
  ]
}`;
}

function cleanJsonResponse(text: string): string {
  let jsonStr = text.trim();
  if (jsonStr.startsWith("```json")) {
    jsonStr = jsonStr.slice(7);
  } else if (jsonStr.startsWith("```")) {
    jsonStr = jsonStr.slice(3);
  }
  if (jsonStr.endsWith("```")) {
    jsonStr = jsonStr.slice(0, -3);
  }
  return jsonStr.trim();
}

function validateScenes(scenes: PodcastScene[], speakers: PodcastSpeaker[]): PodcastScene[] {
  const validSpeakerNames = speakers.map(s => s.name);
  return scenes.map((scene, idx) => ({
    id: String(idx + 1),
    speaker: validSpeakerNames.includes(scene.speaker) 
      ? scene.speaker 
      : validSpeakerNames[idx % validSpeakerNames.length],
    text: scene.text,
  }));
}

async function generateWithGemini(prompt: string): Promise<string> {
  const response = await ai.models.generateContent({
    model: "gemini-1.5-flash",
    contents: prompt,
  });
  return response.text?.trim() || "";
}

async function generateWithGroq(prompt: string): Promise<string> {
  const config = getGroqConfig();
  
  if (!config.apiKey) {
    throw new Error("Groq API key not configured. Please add it in Settings or set GROQ_API_KEY environment variable.");
  }

  const response = await globalThis.fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({
      model: config.model,
      messages: [{ role: "user", content: prompt }],
      temperature: 0.7,
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Groq API error: ${error}`);
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content?.trim() || "";
}

async function generateText(prompt: string): Promise<string> {
  const provider = getScriptProvider();
  
  if (provider === "groq") {
    return generateWithGroq(prompt);
  }
  
  return generateWithGemini(prompt);
}

export async function generatePodcastScript(
  topic: string,
  speakers: PodcastSpeaker[],
  conversationStyle: "casual" | "informative" | "humorous" | "professional"
): Promise<ScriptGenerationResult> {
  const prompt = buildScriptPrompt(topic, speakers, conversationStyle);

  try {
    const text = await generateText(prompt);
    const jsonStr = cleanJsonResponse(text);
    const result = JSON.parse(jsonStr) as ScriptGenerationResult;
    result.scenes = validateScenes(result.scenes, speakers);
    return result;
  } catch (error) {
    console.error("Script generation error:", error);
    throw new Error(`Failed to generate podcast script: ${error instanceof Error ? error.message : "Unknown error"}`);
  }
}

export async function parseExistingScript(
  script: string,
  speakers: PodcastSpeaker[]
): Promise<ScriptGenerationResult> {
  const prompt = buildParsePrompt(script, speakers);

  try {
    const text = await generateText(prompt);
    const jsonStr = cleanJsonResponse(text);
    const result = JSON.parse(jsonStr) as ScriptGenerationResult;
    result.scenes = validateScenes(result.scenes, speakers);
    return result;
  } catch (error) {
    console.error("Script parsing error:", error);
    throw new Error(`Failed to parse script: ${error instanceof Error ? error.message : "Unknown error"}`);
  }
}
