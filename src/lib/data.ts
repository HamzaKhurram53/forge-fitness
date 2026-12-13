import type { SupabaseClient } from "@supabase/supabase-js";
import { FALLBACK_PLANS, type Plan } from "./config";
import { monthKey, monthStart, nextMonthStart, todayKarachi, addMonths } from "./dates";

export async function getPlans(db: SupabaseClient | null): Promise<Plan[]> {
  if (!db) return FALLBACK_PLANS;
  const { data, error } = await db.from("plans").select("*").eq("is_active", true).order("sort_order");
  return error || !data?.length ? FALLBACK_PLANS : (data as Plan[]);
}

/** Personal-training add-on price from the plans catalogue (never hardcoded in UI logic). */
export const personalTrainingPrice = (plans: Plan[]) =>
  plans.find((p) => p.slug === "personal_training")?.price_pkr
  ?? FALLBACK_PLANS.find((p) => p.slug === "personal_training")!.price_pkr;

/**
 * Insert/update a member row, tolerating the personal_training column not
 * existing yet (migration 20261212000007 is applied after deploy). If the
 * write fails because the column is missing, retry without the flag and
 * log it — a join must never fail because of the PT checkbox. The flag is
 * kept on the returned row so the welcome email can still mention it.
 */
const missingPtColumn = (error: { code?: string; message?: string } | null) =>
  Boolean(error) && /personal_training|PGRST204|42703/.test(`${error!.code || ""} ${error!.message || ""}`);

export async function insertMember(db: SupabaseClient, row: Record<string, unknown>) {
  const res = await db.from("members").insert(row).select("*").single();
  if (!res.error || !("personal_training" in row) || !missingPtColumn(res.error)) return res;
  console.error("members.personal_training column missing (migration 20261212000007 not applied yet); retrying member insert without it",
    { code: res.error.code, message: res.error.message });
  const { personal_training, ...rest } = row;
  const retry = await db.from("members").insert(rest).select("*").single();
  if (!retry.error && retry.data) retry.data.personal_training = personal_training;
  return retry;
}

export async function updateMemberFields(db: SupabaseClient, id: string, fields: Record<string, unknown>) {
  const res = await db.from("members").update(fields).eq("id", id).select("*").single();
  if (!res.error || !("personal_training" in fields) || !missingPtColumn(res.error)) return res;
  console.error("members.personal_training column missing (migration 20261212000007 not applied yet); retrying member update without it",
    { code: res.error.code, message: res.error.message });
  const { personal_training, ...rest } = fields;
  const retry = await db.from("members").update(rest).eq("id", id).select("*").single();
  if (!retry.error && retry.data) retry.data.personal_training = personal_training;
  return retry;
}

export const sum = (rows: { amount_pkr: number }[] | null | undefined) =>
  (rows || []).reduce((a, r) => a + Number(r.amount_pkr || 0), 0);

/** Revenue = payments received in the month. Expenses = dated in the month. Admin-only callers. */
export async function profitLoss(db: SupabaseClient, key: string) {
  const from = monthStart(key), to = nextMonthStart(key);
  const [p, e] = await Promise.all([
    db.from("payments").select("amount_pkr,method,paid_at").gte("paid_at", from).lt("paid_at", to),
    db.from("expenses").select("amount_pkr,category,expense_date").gte("expense_date", from).lt("expense_date", to),
  ]);
  const revenue = sum(p.data), expenses = sum(e.data);
  const byCategory: Record<string, number> = {};
  (e.data || []).forEach((r: { category: string; amount_pkr: number }) => { byCategory[r.category] = (byCategory[r.category] || 0) + r.amount_pkr; });
  const byMethod: Record<string, number> = {};
  (p.data || []).forEach((r: { method: string; amount_pkr: number }) => { byMethod[r.method] = (byMethod[r.method] || 0) + r.amount_pkr; });
  return { key, revenue, expenses, profit: revenue - expenses, byCategory, byMethod, paymentCount: p.data?.length || 0 };
}

export async function profitLossSeries(db: SupabaseClient, months = 6) {
  const today = todayKarachi();
  const keys = Array.from({ length: months }, (_, i) => monthKey(addMonths(today, i - (months - 1))));
  return Promise.all(keys.map((k) => profitLoss(db, k)));
}

export function csvEscape(v: unknown): string {
  const s = v === null || v === undefined ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
export const toCsv = (headers: string[], rows: unknown[][]) =>
  [headers, ...rows].map((r) => r.map(csvEscape).join(",")).join("\n") + "\n";
