"use server";
import { revalidatePath } from "next/cache";
import { aiErrorMessage, aiModelName, askModelVisionJSON } from "@/lib/ai";
import {
  FORM_EXERCISES, FormCheckResult, formChecksToday, saveAiFeedback,
  saveFormCheck, type FormCheckResultT,
} from "@/lib/ai-features";
import { requireMember } from "@/lib/portal";
import { FORM_CHECK_PROMPT } from "@/lib/prompts";
import { logIntegration } from "@/lib/supabase";

/**
 * AI Form Check — same pipeline as AI Coach, with a vision model.
 * The photo is analysed in memory and discarded; only the result JSON
 * is stored (privacy by design). No identifiers go to the provider.
 */

export type FormCheckState = {
  ok: boolean;
  message: string;
  result?: FormCheckResultT;
  checkId?: string | null;
  saved?: boolean;
} | null;

const DAILY_LIMIT = 10;
const MAX_BASE64_CHARS = 5_600_000; // ~4 MB image
const ALLOWED_MIME = ["image/jpeg", "image/png", "image/webp"];
const str = (f: FormData, k: string) => String(f.get(k) || "").trim();

export async function analyseForm(
  _prev: FormCheckState, f: FormData,
): Promise<FormCheckState> {
  const { member } = await requireMember();

  const exerciseChoice = str(f, "exercise");
  const otherText = str(f, "exerciseOther").slice(0, 80);
  const exercise = exerciseChoice === "Other" ? (otherText || "Other exercise") : exerciseChoice;
  if (!(FORM_EXERCISES as readonly string[]).includes(exerciseChoice)) {
    return { ok: false, message: "Please choose an exercise from the list." };
  }

  // Image arrives as a data URL from the client-side compressor.
  const dataUrl = str(f, "imageData");
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match || !ALLOWED_MIME.includes(match[1])) {
    return { ok: false, message: "Please add a photo (JPG, PNG or WebP) of your exercise form." };
  }
  const [, mimeType, base64] = match;
  if (base64.length > MAX_BASE64_CHARS) {
    return { ok: false, message: "That photo is too large. Please use a smaller photo (under 4 MB)." };
  }

  if ((await formChecksToday(member.id)) >= DAILY_LIMIT) {
    return { ok: false, message: `Daily limit reached (${DAILY_LIMIT} form checks per day). Your past checks are below — try again tomorrow.` };
  }

  const userText = `The member says this photo shows: ${exercise}. Assess the visible form for that exercise.`;
  let result: FormCheckResultT;
  try {
    let raw = await askModelVisionJSON(FORM_CHECK_PROMPT, userText, base64, mimeType);
    let verified = FormCheckResult.safeParse(raw);
    if (!verified.success) {
      raw = await askModelVisionJSON(
        FORM_CHECK_PROMPT,
        `${userText}\n\nIMPORTANT: your previous reply did not match the required JSON shape. Reply with ONLY the JSON object in exactly the specified shape.`,
        base64, mimeType,
      );
      verified = FormCheckResult.safeParse(raw);
    }
    if (!verified.success) {
      await logIntegration("ai", "form_check", "failed", { entityType: "member", entityId: member.id, error: "AI output failed schema validation" });
      return { ok: false, message: "The AI returned a result we could not read. Please try again with a clear, full-body photo." };
    }
    result = verified.data;
  } catch (err) {
    await logIntegration("ai", "form_check", "failed", { entityType: "member", entityId: member.id, error: err instanceof Error ? err.message : "unknown" });
    return { ok: false, message: aiErrorMessage(err, "AI Form Check") };
  }

  const checkId = await saveFormCheck(member.id, exercise, result, aiModelName());
  await logIntegration("ai", "form_check", "success", { entityType: "member", entityId: member.id });
  revalidatePath("/portal/form-check");
  return {
    ok: true,
    message: result.confidence === "low"
      ? "The photo was hard to assess — see the retake advice below and try again."
      : checkId
        ? "Form check complete and saved to your history."
        : "Form check complete. (It could not be saved to your history yet.)",
    result,
    checkId,
    saved: Boolean(checkId),
  };
}

export async function formCheckFeedback(f: FormData) {
  const { member } = await requireMember();
  const id = str(f, "checkId");
  const feedback = str(f, "feedback");
  if (id && (feedback === "accurate" || feedback === "not_accurate")) {
    await saveAiFeedback("ai_form_checks", id, member.id, feedback);
  }
  revalidatePath("/portal/form-check");
}
