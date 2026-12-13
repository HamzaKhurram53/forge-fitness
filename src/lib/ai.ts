import { env } from "./supabase";

/**
 * ALL AI provider code lives in this one file (semester-project guide,
 * Stage 6): switching provider later means changing only this module.
 *
 * Provider: Google Gemini REST API via fetch — no SDK dependency.
 * The API key is server-only (AI_API_KEY, never NEXT_PUBLIC_) and every
 * call happens from a server action after auth + input validation.
 * Callers validate the returned JSON with zod before storing/presenting.
 */

export class AiNotConfigured extends Error {
  constructor() {
    super("AI is not configured yet (AI_API_KEY missing).");
    this.name = "AiNotConfigured";
  }
}

export class AiRequestFailed extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AiRequestFailed";
  }
}

export const aiModelName = () => env.aiModel;

interface GeminiPart {
  text?: string;
  inlineData?: { mimeType: string; data: string };
}

async function callGemini(systemPrompt: string, parts: GeminiPart[]): Promise<unknown> {
  if (!env.aiApiKey) throw new AiNotConfigured();
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(env.aiModel)}:generateContent`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45_000);
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": env.aiApiKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: "user", parts }],
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0.4,
          maxOutputTokens: 4096,
        },
      }),
      signal: controller.signal,
      cache: "no-store",
    });
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new AiRequestFailed("The AI took too long to respond. Please try again.");
    }
    throw new AiRequestFailed("Could not reach the AI service. Please try again in a moment.");
  } finally {
    clearTimeout(timer);
  }

  if (!res.ok) {
    // Log status only — never the key, never the member's input.
    console.error(`Gemini request failed: HTTP ${res.status}`);
    if (res.status === 429) {
      throw new AiRequestFailed("The AI service is busy right now (rate limit). Please try again in a few minutes.");
    }
    throw new AiRequestFailed("The AI service returned an error. Please try again in a moment.");
  }

  const data = (await res.json().catch(() => null)) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  } | null;
  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";
  if (!text.trim()) throw new AiRequestFailed("The AI returned an empty response. Please try again.");
  // Extract the JSON object even if the model wrapped it in prose/fences.
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end <= start) {
    throw new AiRequestFailed("The AI response could not be read. Please try again.");
  }
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    throw new AiRequestFailed("The AI response could not be read. Please try again.");
  }
}

/** Text in → parsed JSON out (caller zod-validates the shape). */
export async function askModelForJSON(systemPrompt: string, userText: string): Promise<unknown> {
  return callGemini(systemPrompt, [{ text: userText }]);
}

/** Text + one inline image in → parsed JSON out (caller zod-validates). */
export async function askModelVisionJSON(
  systemPrompt: string,
  userText: string,
  imageBase64: string,
  mimeType: string,
): Promise<unknown> {
  return callGemini(systemPrompt, [
    { text: userText },
    { inlineData: { mimeType, data: imageBase64 } },
  ]);
}

/** Friendly UI message for any AI error; never leaks provider internals. */
export function aiErrorMessage(err: unknown, feature: string): string {
  if (err instanceof AiNotConfigured) {
    return `${feature} is being set up — please check back soon.`;
  }
  if (err instanceof AiRequestFailed) return err.message;
  return "Something went wrong while generating. Please try again in a moment.";
}
