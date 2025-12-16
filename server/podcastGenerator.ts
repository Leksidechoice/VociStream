import { GoogleGenAI } from "@google/genai";
import type { PodcastScene, PodcastSpeaker } from "@shared/schema";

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

export async function generatePodcastScript(
  topic: string,
  speakers: PodcastSpeaker[],
  conversationStyle: "casual" | "informative" | "humorous" | "professional"
): Promise<ScriptGenerationResult> {
  const speakerNames = speakers.map(s => s.name).join(", ");
  const speakerCount = speakers.length;

  const styleDescriptions: Record<string, string> = {
    casual: "friendly and relaxed, like friends chatting",
    informative: "educational and fact-based, like a documentary",
    humorous: "witty and entertaining with jokes",
    professional: "formal and authoritative, like news anchors",
  };

  const prompt = `You are a podcast script generator. Create a natural dialogue between ${speakerCount} speakers (${speakerNames}) on the topic: "${topic}".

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

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.0-flash",
      contents: prompt,
    });

    const text = response.text?.trim() || "";
    
    // Clean up any markdown formatting
    let jsonStr = text;
    if (jsonStr.startsWith("```json")) {
      jsonStr = jsonStr.slice(7);
    } else if (jsonStr.startsWith("```")) {
      jsonStr = jsonStr.slice(3);
    }
    if (jsonStr.endsWith("```")) {
      jsonStr = jsonStr.slice(0, -3);
    }
    jsonStr = jsonStr.trim();

    const result = JSON.parse(jsonStr) as ScriptGenerationResult;
    
    // Validate and ensure speaker names match
    const validSpeakerNames = speakers.map(s => s.name);
    result.scenes = result.scenes.map((scene, idx) => ({
      id: String(idx + 1),
      speaker: validSpeakerNames.includes(scene.speaker) 
        ? scene.speaker 
        : validSpeakerNames[idx % validSpeakerNames.length],
      text: scene.text,
    }));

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
  const speakerNames = speakers.map(s => s.name).join(", ");

  const prompt = `You are a script parser. Convert the following script into a structured podcast format.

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

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.0-flash",
      contents: prompt,
    });

    const text = response.text?.trim() || "";
    
    // Clean up markdown
    let jsonStr = text;
    if (jsonStr.startsWith("```json")) {
      jsonStr = jsonStr.slice(7);
    } else if (jsonStr.startsWith("```")) {
      jsonStr = jsonStr.slice(3);
    }
    if (jsonStr.endsWith("```")) {
      jsonStr = jsonStr.slice(0, -3);
    }
    jsonStr = jsonStr.trim();

    const result = JSON.parse(jsonStr) as ScriptGenerationResult;
    
    // Validate speaker names
    const validSpeakerNames = speakers.map(s => s.name);
    result.scenes = result.scenes.map((scene, idx) => ({
      id: String(idx + 1),
      speaker: validSpeakerNames.includes(scene.speaker) 
        ? scene.speaker 
        : validSpeakerNames[idx % validSpeakerNames.length],
      text: scene.text,
    }));

    return result;
  } catch (error) {
    console.error("Script parsing error:", error);
    throw new Error(`Failed to parse script: ${error instanceof Error ? error.message : "Unknown error"}`);
  }
}
