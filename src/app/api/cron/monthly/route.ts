import { NextResponse } from "next/server";
import { cronAuthorized, runMonthlySummary } from "@/lib/reports";
import { supabaseService } from "@/lib/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Manual/extra trigger for the monthly P/L email. Normally the daily cron does this on the 1st. */
export async function GET(req: Request) {
  if (!cronAuthorized(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = supabaseService();
  if (!db) return NextResponse.json({ error: "Supabase service role not configured" }, { status: 503 });
  const period = new URL(req.url).searchParams.get("period") || undefined;
  return NextResponse.json({ ok: true, monthly: await runMonthlySummary(db, period) });
}
export const POST = GET;
