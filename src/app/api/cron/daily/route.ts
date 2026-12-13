import { NextResponse } from "next/server";
import { todayKarachi } from "@/lib/dates";
import { cronAuthorized, runDailyCheck, runMonthlySummary } from "@/lib/reports";
import { supabaseService } from "@/lib/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Vercel Cron: 16:00 UTC = 9:00 PM Asia/Karachi, once a day (Hobby-friendly).
 * Sends 2-days-before-expiry reminders (idempotent) + the admin daily report,
 * and on the 1st of the month also the previous month's profit/loss summary,
 * so only ONE cron job is needed on the free plan.
 */
export async function GET(req: Request) {
  if (!cronAuthorized(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = supabaseService();
  if (!db) return NextResponse.json({ error: "Supabase service role not configured" }, { status: 503 });
  const today = todayKarachi();
  const daily = await runDailyCheck(db, today);
  const monthly = today.endsWith("-01") ? await runMonthlySummary(db) : null;
  return NextResponse.json({ ok: true, daily, monthly });
}
export const POST = GET;
