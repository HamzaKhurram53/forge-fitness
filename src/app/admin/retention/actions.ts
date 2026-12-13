"use server";
import { revalidatePath } from "next/cache";
import { aiErrorMessage, aiModelName, askModelForJSON } from "@/lib/ai";
import {
  RetentionResult, getRetentionSignals, retentionPromptTable,
  retentionRunsToday, saveRetentionRun, type RetentionResultT,
} from "@/lib/ai-features";
import { assertStaff } from "@/lib/auth";
import { RETENTION_PROMPT } from "@/lib/prompts";
import { logIntegration } from "@/lib/supabase";

/**
 * AI Retention (admin only) — signals are computed server-side from
 * attendance/membership data, the AI judges risk and drafts WhatsApp
 * messages, output is zod-verified and memberIds are checked against
 * the real list (unknown ids dropped). Phone/email never go to the AI;
 * the wa.me link is built from the database phone at presentation time.
 */

export type RetentionState = {
  ok: boolean;
  message: string;
  result?: RetentionResultT;
  saved?: boolean;
} | null;

const DAILY_LIMIT = 10;
const RISK_ORDER = { high: 0, medium: 1, low: 2 } as const;

export async function runRetentionAnalysis(
  _prev: RetentionState, _f: FormData,
): Promise<RetentionState> {
  let staff;
  try {
    staff = await assertStaff("admin");
  } catch {
    return { ok: false, message: "Admin access only." };
  }

  if ((await retentionRunsToday()) >= DAILY_LIMIT) {
    return { ok: false, message: `Daily limit reached (${DAILY_LIMIT} analyses per day). The last run is shown below.` };
  }

  const signals = await getRetentionSignals();
  if (signals.length === 0) {
    return { ok: false, message: "No active or pending members to analyse yet." };
  }
  const userText = retentionPromptTable(signals);

  let result: RetentionResultT;
  try {
    let raw = await askModelForJSON(RETENTION_PROMPT, userText);
    let verified = RetentionResult.safeParse(raw);
    if (!verified.success) {
      raw = await askModelForJSON(
        RETENTION_PROMPT,
        `${userText}\n\nIMPORTANT: your previous reply did not match the required JSON shape. Reply with ONLY the JSON object in exactly the specified shape, copying memberId values exactly.`,
      );
      verified = RetentionResult.safeParse(raw);
    }
    if (!verified.success) {
      await logIntegration("ai", "retention_run", "failed", { error: "AI output failed schema validation" });
      return { ok: false, message: "The AI returned a result we could not read. Please try again." };
    }
    result = verified.data;
  } catch (err) {
    await logIntegration("ai", "retention_run", "failed", { error: err instanceof Error ? err.message : "unknown" });
    return { ok: false, message: aiErrorMessage(err, "AI Retention") };
  }

  // Trust nothing from the model: keep only real memberIds, use DB names,
  // sort high → low risk.
  const byId = new Map(signals.map((s) => [s.memberId, s]));
  result = {
    summary: result.summary,
    atRisk: result.atRisk
      .filter((r) => byId.has(r.memberId))
      .map((r) => ({ ...r, name: byId.get(r.memberId)!.name }))
      .sort((a, b) => RISK_ORDER[a.riskLevel] - RISK_ORDER[b.riskLevel]),
  };

  const runId = await saveRetentionRun(result, aiModelName(), staff.profile.id);
  await logIntegration("ai", "retention_run", "success", {});
  revalidatePath("/admin/retention");
  return {
    ok: true,
    message: runId
      ? `Analysis complete — ${result.atRisk.length} member(s) need attention.`
      : `Analysis complete — ${result.atRisk.length} member(s) need attention. (This run could not be saved yet.)`,
    result,
    saved: Boolean(runId),
  };
}
