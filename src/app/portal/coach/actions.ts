"use server";
import { revalidatePath } from "next/cache";
import { aiErrorMessage, aiModelName, askModelForJSON } from "@/lib/ai";
import {
  CoachInput, CoachPlan, coachPlansToday, getCoachPlans, saveAiFeedback,
  saveCoachPlan, type CoachPlanT,
} from "@/lib/ai-features";
import { attendanceStreak, visitsInMonth } from "@/lib/attendance";
import { monthKey, todayKarachi } from "@/lib/dates";
import { requireMember } from "@/lib/portal";
import { COACH_PROMPT } from "@/lib/prompts";
import { logIntegration } from "@/lib/supabase";

/**
 * AI Coach server action — guide Stage 6 pipeline:
 * auth (requireMember) → zod-validate input → daily limit → prepare with
 * stored history (attendance aggregates, previous plan) → AI call →
 * zod-verify output (one stricter retry) → store → present + feedback.
 * Phone/email/roll number are never sent to the AI provider.
 */

export type CoachState = {
  ok: boolean;
  message: string;
  plan?: CoachPlanT;
  planId?: string | null;
  saved?: boolean;
} | null;

const DAILY_LIMIT = 5;
const str = (f: FormData, k: string) => String(f.get(k) || "").trim();

export async function generateCoachPlan(
  _prev: CoachState, f: FormData,
): Promise<CoachState> {
  const { member, plans, attendance } = await requireMember();

  const parsed = CoachInput.safeParse({
    goal: str(f, "goal"),
    experience: str(f, "experience"),
    daysPerWeek: str(f, "daysPerWeek"),
    sessionMinutes: str(f, "sessionMinutes"),
    equipment: str(f, "equipment"),
    limitations: str(f, "limitations"),
    weightKg: str(f, "weightKg"),
    heightCm: str(f, "heightCm"),
    age: str(f, "age"),
    sex: str(f, "sex"),
    diet: str(f, "diet"),
    dietNotes: str(f, "dietNotes"),
  });
  if (!parsed.success) {
    return { ok: false, message: "Please check the form — weight (30-300 kg), height (100-250 cm), age and all selections are required." };
  }
  const input = parsed.data;

  if ((await coachPlansToday(member.id)) >= DAILY_LIMIT) {
    return { ok: false, message: `Daily limit reached (${DAILY_LIMIT} plans per day). Your saved plans are below — try again tomorrow.` };
  }

  // Prepare: history-aware context (aggregates only, no personal identifiers).
  const today = todayKarachi();
  const streak = attendanceStreak(attendance.dates, today);
  const monthVisits = visitsInMonth(attendance.dates, monthKey(today));
  const memberPlan = plans.find((p) => p.slug === member.plan_slug);
  const previous = (await getCoachPlans(member.id, 1))[0];
  const userText = [
    "Member profile:",
    `- Goal: ${input.goal.replace(/_/g, " ")}`,
    `- Experience: ${input.experience}`,
    `- Training days per week: ${input.daysPerWeek}, session length: ${input.sessionMinutes} minutes`,
    `- Equipment: ${input.equipment.replace(/_/g, " ")}`,
    `- Injuries/limitations: ${input.limitations || "none reported"}`,
    `- Weight: ${input.weightKg} kg, height: ${input.heightCm} cm, age: ${input.age}, sex: ${input.sex}`,
    `- Diet preference: ${input.diet.replace(/_/g, " ")}${input.dietNotes ? ` (${input.dietNotes})` : ""}`,
    `- Membership plan: ${memberPlan?.name || member.plan_slug || "member"}${member.personal_training ? ", with personal training" : ""}`,
    `- Attendance: current streak ${streak} day(s), ${monthVisits} visit(s) this month`,
    previous
      ? `- Previous AI plan (goal: ${previous.inputs.goal.replace(/_/g, " ")}, ${previous.inputs.daysPerWeek} days/week): "${previous.plan.summary}" — progress from it, do not repeat it word for word.`
      : "- No previous AI plan.",
    `Build the plan with exactly ${input.daysPerWeek} training days in weeklySchedule.`,
  ].join("\n");

  let plan: CoachPlanT;
  try {
    let raw = await askModelForJSON(COACH_PROMPT, userText);
    let verified = CoachPlan.safeParse(raw);
    if (!verified.success) {
      // One retry with a stricter instruction (guide 12.4).
      raw = await askModelForJSON(
        COACH_PROMPT,
        `${userText}\n\nIMPORTANT: your previous reply did not match the required JSON shape. Reply with ONLY the JSON object in exactly the specified shape, all numbers as numbers.`,
      );
      verified = CoachPlan.safeParse(raw);
    }
    if (!verified.success) {
      await logIntegration("ai", "coach_plan", "failed", { entityType: "member", entityId: member.id, error: "AI output failed schema validation" });
      return { ok: false, message: "The AI returned a plan we could not read. Please try again." };
    }
    plan = verified.data;
  } catch (err) {
    await logIntegration("ai", "coach_plan", "failed", { entityType: "member", entityId: member.id, error: err instanceof Error ? err.message : "unknown" });
    return { ok: false, message: aiErrorMessage(err, "AI Coach") };
  }

  const planId = await saveCoachPlan(member.id, input, plan, aiModelName());
  await logIntegration("ai", "coach_plan", "success", { entityType: "member", entityId: member.id });
  revalidatePath("/portal/coach");
  return {
    ok: true,
    message: planId
      ? "Your personal plan is ready and saved below."
      : "Your plan is ready. (It could not be saved to your history yet — screenshot it, and it will save once setup is complete.)",
    plan,
    planId,
    saved: Boolean(planId),
  };
}

export async function coachPlanFeedback(f: FormData) {
  const { member } = await requireMember();
  const id = str(f, "planId");
  const feedback = str(f, "feedback");
  if (id && (feedback === "fits" || feedback === "not_quite")) {
    await saveAiFeedback("ai_plans", id, member.id, feedback);
  }
  revalidatePath("/portal/coach");
}
