import { env } from "./supabase";

/**
 * ALL AI provider code lives in this one file (semester-project guide,
 * Stage 6): switching provider later means changing only this module.
 *
 * Provider: Groq (OpenAI-compatible REST API) via fetch — no SDK.
 * Text model: AI_MODEL env (default openai/gpt-oss-120b).
 * Vision model: qwen/qwen3.8-27b.
 * (Originally Google Gemini; switched 2026-12-13 after Google blocked
 * free-tier keys for the gym account with 401/403 errors.)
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

const VISION_MODEL = "qwen/qwen3.8-27b";

type ContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

async function callGroq(model: string, systemPrompt: string, content: ContentPart[]): Promise<unknown> {
  if (!env.aiApiKey) throw new AiNotConfigured();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45_000);
  let res: Response;
  try {
    res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${env.aiApiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content },
        ],
        response_format: { type: "json_object" },
        temperature: 0.4,
        max_tokens: 4096,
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
    console.error(`Groq request failed: HTTP ${res.status}`);
    if (res.status === 429) {
      throw new AiRequestFailed("The AI service is busy right now (rate limit). Please try again in a few minutes.");
    }
    throw new AiRequestFailed("The AI service returned an error. Please try again in a moment.");
  }

  const data = (await res.json().catch(() => null)) as {
    choices?: { message?: { content?: string } }[];
  } | null;
  const text = data?.choices?.[0]?.message?.content || "";
  if (!text.trim()) throw new AiRequestFailed("The AI returned an empty response. Please try again.");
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
  return callGroq(env.aiModel, systemPrompt, [{ type: "text", text: userText }]);
}

/** Text + one inline image in → parsed JSON out (caller zod-validates). */
export async function askModelVisionJSON(
  systemPrompt: string,
  userText: string,
  imageBase64: string,
  mimeType: string,
): Promise<unknown> {
  return callGroq(VISION_MODEL, systemPrompt, [
    { type: "text", text: userText },
    { type: "image_url", image_url: { url: `data:${mimeType};base64,${imageBase64}` } },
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
