import { z } from "zod";
import { attendanceStreak } from "./attendance";
import { addDays, memberState, todayKarachi, type MemberState } from "./dates";
import { supabaseService } from "./supabase";
import type { Member } from "./types";

/**
 * AI feature schemas + data access (guide Stage 6 pipeline):
 * validate input (zod) → prepare with stored history → call AI (lib/ai.ts)
 * → verify output (zod schemas below) → store result+model+timestamp →
 * present as designed UI with feedback.
 *
 * Privacy: member phone/email/roll number are NEVER sent to the AI
 * provider. Coach context is goal inputs + attendance aggregates;
 * retention sends names + signals only. Form-check photos are analysed
 * and discarded — only the result JSON is stored.
 *
 * Everything degrades gracefully until migration 20261213000008 is run:
 * history reads return [], counts return 0, inserts report saved:false.
 */

// ---------------------------------------------------------------- schemas

export const CoachInput = z.object({
  goal: z.enum(["lose_fat", "build_muscle", "strength", "general_fitness"]),
  experience: z.enum(["beginner", "intermediate", "advanced"]),
  daysPerWeek: z.coerce.number().int().min(2).max(6),
  sessionMinutes: z.coerce.number().int().min(30).max(120),
  equipment: z.enum(["full_gym", "dumbbells_only", "bodyweight"]),
  limitations: z.string().trim().max(500).optional().default(""),
  weightKg: z.coerce.number().min(30).max(300),
  heightCm: z.coerce.number().min(100).max(250),
  age: z.coerce.number().int().min(12).max(100),
  sex: z.enum(["male", "female"]),
  diet: z.enum(["no_restriction", "vegetarian", "high_protein_budget", "low_carb"]),
  dietNotes: z.string().trim().max(300).optional().default(""),
});
export type CoachInputT = z.infer<typeof CoachInput>;

const strList = (max: number) => z.array(z.string().trim().min(1).max(600)).max(max).default([]);

export const CoachPlan = z.object({
  summary: z.string().trim().min(1).max(1500),
  weeklySchedule: z.array(z.object({
    day: z.string().trim().min(1).max(80),
    focus: z.string().trim().min(1).max(120),
    exercises: z.array(z.object({
      name: z.string().trim().min(1).max(120),
      sets: z.coerce.string().trim().max(20),
      reps: z.coerce.string().trim().max(30),
      rest: z.coerce.string().trim().max(30),
      notes: z.string().trim().max(300).default(""),
    })).min(1).max(10),
  })).min(1).max(7),
  nutrition: z.object({
    calories: z.coerce.number().min(800).max(8000),
    protein_g: z.coerce.number().min(0).max(600),
    carbs_g: z.coerce.number().min(0).max(1200),
    fats_g: z.coerce.number().min(0).max(400),
    water_l: z.coerce.number().min(0).max(12),
    mealIdeas: strList(8),
  }),
  progressionTips: strList(8),
  safetyNotes: strList(8),
});
export type CoachPlanT = z.infer<typeof CoachPlan>;

export { FORM_EXERCISES } from "./prompts";

export const FormCheckResult = z.object({
  exerciseDetected: z.string().trim().min(1).max(120),
  overallScore: z.coerce.number().int().min(0).max(10),
  whatsGood: strList(6),
  corrections: z.array(z.object({
    issue: z.string().trim().min(1).max(400),
    fix: z.string().trim().min(1).max(400),
    cue: z.string().trim().max(160).default(""),
  })).max(6).default([]),
  safetyWarnings: strList(5),
  confidence: z.enum(["low", "medium", "high"]),
  disclaimer: z.string().trim().max(500).default(
    "AI form check from one photo — general guidance only, not medical advice. Ask a FORGE trainer to check your form in person.",
  ),
});
export type FormCheckResultT = z.infer<typeof FormCheckResult>;

export const RetentionResult = z.object({
  summary: z.string().trim().min(1).max(2000),
  atRisk: z.array(z.object({
    memberId: z.string().trim().min(1).max(64),
    name: z.string().trim().min(1).max(120),
    riskLevel: z.enum(["low", "medium", "high"]),
    reasons: strList(5),
    suggestedAction: z.string().trim().min(1).max(600),
    whatsappMessage: z.string().trim().min(1).max(1200),
  })).max(100).default([]),
});
export type RetentionResultT = z.infer<typeof RetentionResult>;

// ------------------------------------------------------------ stored rows

export interface AiPlanRow {
  id: string; member_id: string; inputs: CoachInputT; plan: CoachPlanT;
  model: string; feedback: string | null; created_at: string;
}
export interface AiFormCheckRow {
  id: string; member_id: string; exercise: string; result: FormCheckResultT;
  model: string; feedback: string | null; created_at: string;
}
export interface AiRetentionRunRow {
  id: string; result: RetentionResultT; model: string;
  created_by: string | null; created_at: string;
}

const startOfTodayKarachiISO = () => `${todayKarachi()}T00:00:00+05:00`;

async function countToday(table: string, memberId?: string): Promise<number> {
  const db = supabaseService();
  if (!db) return 0;
  try {
    let q = db.from(table).select("id", { count: "exact", head: true })
      .gte("created_at", startOfTodayKarachiISO());
    if (memberId) q = q.eq("member_id", memberId);
    const { count, error } = await q;
    if (error) return 0;
    return count ?? 0;
  } catch { return 0; }
}

export const coachPlansToday = (memberId: string) => countToday("ai_plans", memberId);
export const formChecksToday = (memberId: string) => countToday("ai_form_checks", memberId);
export const retentionRunsToday = () => countToday("ai_retention_runs");

export async function getCoachPlans(memberId: string, limit = 10): Promise<AiPlanRow[]> {
  const db = supabaseService();
  if (!db) return [];
  try {
    const { data, error } = await db.from("ai_plans").select("*")
      .eq("member_id", memberId).order("created_at", { ascending: false }).limit(limit);
    if (error || !data) return [];
    return data.filter((r) => CoachPlan.safeParse(r.plan).success) as AiPlanRow[];
  } catch { return []; }
}

// ------------------------------------------- searchable/paginated history

export interface HistoryPage<T> { rows: T[]; total: number; page: number; pageCount: number }
export const HISTORY_PAGE_SIZE = 5;

const clampPage = (page: number, total: number) => {
  const pageCount = Math.max(1, Math.ceil(total / HISTORY_PAGE_SIZE));
  return { page: Math.min(Math.max(1, Math.floor(page) || 1), pageCount), pageCount };
};

/**
 * Coach history with search (goal text), feedback filter and pagination.
 * All filtering happens in the database query, always scoped to the
 * member. Goal is an enum, so the search text is matched against the
 * known goal values (e.g. "muscle" → build_muscle) and applied as an
 * inputs->>goal filter; unmatched text simply returns no rows.
 */
export async function getCoachPlansPage(
  memberId: string, opts: { q?: string; feedback?: string; page?: number } = {},
): Promise<HistoryPage<AiPlanRow>> {
  const empty = { rows: [], total: 0, page: 1, pageCount: 1 };
  const db = supabaseService();
  if (!db) return empty;
  try {
    let query = db.from("ai_plans").select("*", { count: "exact" }).eq("member_id", memberId);
    const q = (opts.q || "").trim().toLowerCase().replace(/\s+/g, "_");
    if (q) {
      const goals = ["lose_fat", "build_muscle", "strength", "general_fitness"]
        .filter((g) => g.includes(q));
      if (goals.length === 0) return empty;
      query = query.in("inputs->>goal", goals);
    }
    if (opts.feedback === "fits" || opts.feedback === "not_quite") {
      query = query.eq("feedback", opts.feedback);
    } else if (opts.feedback === "none") {
      query = query.is("feedback", null);
    }
    const { data, error } = await query
      .order("created_at", { ascending: false })
      .range(0, 499);
    if (error || !data) return empty;
    const valid = data.filter((r) => CoachPlan.safeParse(r.plan).success) as AiPlanRow[];
    const { page, pageCount } = clampPage(opts.page || 1, valid.length);
    const start = (page - 1) * HISTORY_PAGE_SIZE;
    return { rows: valid.slice(start, start + HISTORY_PAGE_SIZE), total: valid.length, page, pageCount };
  } catch { return empty; }
}

/**
 * Form-check history with search (exercise text), feedback filter and
 * pagination, database-filtered and member-scoped like the coach history.
 */
export async function getFormChecksPage(
  memberId: string, opts: { q?: string; feedback?: string; page?: number } = {},
): Promise<HistoryPage<AiFormCheckRow>> {
  const empty = { rows: [], total: 0, page: 1, pageCount: 1 };
  const db = supabaseService();
  if (!db) return empty;
  try {
    let query = db.from("ai_form_checks").select("*", { count: "exact" }).eq("member_id", memberId);
    const q = (opts.q || "").trim().replace(/[%_\\]/g, "");
    if (q) query = query.ilike("exercise", `%${q}%`);
    if (opts.feedback === "accurate" || opts.feedback === "not_accurate") {
      query = query.eq("feedback", opts.feedback);
    } else if (opts.feedback === "none") {
      query = query.is("feedback", null);
    }
    const { data, error } = await query
      .order("created_at", { ascending: false })
      .range(0, 499);
    if (error || !data) return empty;
    const valid = data.filter((r) => FormCheckResult.safeParse(r.result).success) as AiFormCheckRow[];
    const { page, pageCount } = clampPage(opts.page || 1, valid.length);
    const start = (page - 1) * HISTORY_PAGE_SIZE;
    return { rows: valid.slice(start, start + HISTORY_PAGE_SIZE), total: valid.length, page, pageCount };
  } catch { return empty; }
}

export async function saveCoachPlan(
  memberId: string, inputs: CoachInputT, plan: CoachPlanT, model: string,
): Promise<string | null> {
  const db = supabaseService();
  if (!db) return null;
  try {
    const { data, error } = await db.from("ai_plans")
      .insert({ member_id: memberId, inputs, plan, model }).select("id").single();
    if (error) return null;
    return data.id as string;
  } catch { return null; }
}

export async function getFormChecks(memberId: string, limit = 10): Promise<AiFormCheckRow[]> {
  const db = supabaseService();
  if (!db) return [];
  try {
    const { data, error } = await db.from("ai_form_checks").select("*")
      .eq("member_id", memberId).order("created_at", { ascending: false }).limit(limit);
    if (error || !data) return [];
    return data.filter((r) => FormCheckResult.safeParse(r.result).success) as AiFormCheckRow[];
  } catch { return []; }
}

export async function saveFormCheck(
  memberId: string, exercise: string, result: FormCheckResultT, model: string,
): Promise<string | null> {
  const db = supabaseService();
  if (!db) return null;
  try {
    const { data, error } = await db.from("ai_form_checks")
      .insert({ member_id: memberId, exercise, result, model }).select("id").single();
    if (error) return null;
    return data.id as string;
  } catch { return null; }
}

/** Feedback is always scoped to the owning member — never trust the id alone. */
export async function saveAiFeedback(
  table: "ai_plans" | "ai_form_checks", id: string, memberId: string, feedback: string,
): Promise<boolean> {
  const db = supabaseService();
  if (!db) return false;
  try {
    const { error } = await db.from(table).update({ feedback })
      .eq("id", id).eq("member_id", memberId);
    return !error;
  } catch { return false; }
}

export async function getLastRetentionRun(): Promise<AiRetentionRunRow | null> {
  const db = supabaseService();
  if (!db) return null;
  try {
    const { data, error } = await db.from("ai_retention_runs").select("*")
      .order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (error || !data) return null;
    if (!RetentionResult.safeParse(data.result).success) return null;
    return data as AiRetentionRunRow;
  } catch { return null; }
}

export async function saveRetentionRun(
  result: RetentionResultT, model: string, createdBy: string,
): Promise<string | null> {
  const db = supabaseService();
  if (!db) return null;
  try {
    const { data, error } = await db.from("ai_retention_runs")
      .insert({ result, model, created_by: createdBy }).select("id").single();
    if (error) return null;
    return data.id as string;
  } catch { return null; }
}

// ------------------------------------------------------- retention signals

export interface RetentionSignal {
  memberId: string;
  name: string;
  phone: string; // DB only — for the wa.me link, never sent to the AI
  state: MemberState;
  plan: string;
  personalTraining: boolean;
  daysSinceLastCheckin: number | null;
  visitsLast30: number;
  visitsPrev30: number;
  streak: number;
  daysToExpiry: number | null;
  memberSinceDays: number;
}

const dayDiff = (a: string, b: string) =>
  Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);

/** Pure signal computation (unit-checkable): members + attendance dates in, signals out. */
export function computeRetentionSignals(
  members: Pick<Member, "id" | "full_name" | "phone" | "status" | "plan_slug" | "expiry_date" | "start_date" | "personal_training">[],
  attendanceByMember: Map<string, string[]>,
  today = todayKarachi(),
): RetentionSignal[] {
  const last30Start = addDays(today, -29);
  const prev30Start = addDays(today, -59);
  return members
    .filter((m) => m.status === "active" || m.status === "pending")
    .map((m) => {
      const dates = [...(attendanceByMember.get(m.id) || [])].sort().reverse();
      return {
        memberId: m.id,
        name: m.full_name,
        phone: m.phone,
        state: memberState(m, today),
        plan: m.plan_slug || "—",
        personalTraining: Boolean(m.personal_training),
        daysSinceLastCheckin: dates.length ? dayDiff(dates[0], today) : null,
        visitsLast30: dates.filter((d) => d >= last30Start && d <= today).length,
        visitsPrev30: dates.filter((d) => d >= prev30Start && d < last30Start).length,
        streak: attendanceStreak(dates, today),
        daysToExpiry: m.expiry_date ? dayDiff(today, m.expiry_date) : null,
        memberSinceDays: Math.max(dayDiff(m.start_date, today), 0),
      };
    });
}

export async function getRetentionSignals(): Promise<RetentionSignal[]> {
  const db = supabaseService();
  if (!db) return [];
  const today = todayKarachi();
  const [{ data: members }, { data: attendance }] = await Promise.all([
    db.from("members").select("*").in("status", ["active", "pending"]),
    db.from("attendance").select("member_id, attendance_date")
      .gte("attendance_date", addDays(today, -90)).limit(20000),
  ]);
  const byMember = new Map<string, string[]>();
  for (const row of attendance || []) {
    const list = byMember.get(row.member_id as string) || [];
    list.push(row.attendance_date as string);
    byMember.set(row.member_id as string, list);
  }
  return computeRetentionSignals((members || []) as Member[], byMember, today);
}

/** Compact prompt table — names + signals only, no phone/email/roll. */
export function retentionPromptTable(signals: RetentionSignal[]): string {
  const lines = signals.map((s) => [
    `memberId=${s.memberId}`,
    `name=${s.name}`,
    `state=${s.state}`,
    `plan=${s.plan}`,
    `personalTraining=${s.personalTraining ? "yes" : "no"}`,
    `daysSinceLastCheckin=${s.daysSinceLastCheckin ?? "never"}`,
    `visitsLast30Days=${s.visitsLast30}`,
    `visitsPrevious30Days=${s.visitsPrev30}`,
    `currentStreakDays=${s.streak}`,
    `daysToExpiry=${s.daysToExpiry ?? "unknown"}`,
    `memberForDays=${s.memberSinceDays}`,
  ].join(" | "));
  return `Member signals for FORGE FITNESS today (${todayKarachi()}), ${signals.length} active/pending members:\n${lines.join("\n")}`;
}

export { memberWhatsappLink } from "./config";
