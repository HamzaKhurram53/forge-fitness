import type { SupabaseClient } from "@supabase/supabase-js";
import { GYM, pkr } from "./config";
import { addDays, monthKey, prettyDate, todayKarachi } from "./dates";
import { profitLoss, sum } from "./data";
import { emailShell, escapeHtml, sendEmail } from "./email";
import { env } from "./supabase";
import type { Member } from "./types";

export async function buildDailyReport(db: SupabaseClient, today = todayKarachi()) {
  const in2 = addDays(today, 2), in7 = addDays(today, 7);
  // Pending joins are a subset of the members list — filter them in memory
  // instead of fetching the same table twice.
  const [payments, members] = await Promise.all([
    db.from("payments").select("amount_pkr,method,member_id").eq("paid_at", today),
    db.from("members").select("*").neq("status", "cancelled"),
  ]);
  const all = (members.data || []) as Member[];
  const pending = all.filter((m) => m.status === "pending")
    .sort((a, b) => (b.created_at || "").localeCompare(a.created_at || ""));
  const active = all.filter((m) => m.status === "active" && (!m.expiry_date || m.expiry_date >= today));
  const expiringIn2 = all.filter((m) => m.status === "active" && m.expiry_date === in2);
  const expiring7 = all.filter((m) => m.status === "active" && m.expiry_date && m.expiry_date >= today && m.expiry_date <= in7);
  const expired = all.filter((m) => m.status === "active" && m.expiry_date && m.expiry_date < today);
  const newToday = all.filter((m) => m.created_at?.slice(0, 10) === today);
  return {
    date: today, collection: sum(payments.data), paymentCount: payments.data?.length || 0,
    activeCount: active.length, pendingCount: pending.length,
    expiredCount: expired.length, newTodayCount: newToday.length,
    expiringIn2, expiring7, expired: expired.slice(0, 20), pending: pending as Member[],
  };
}

const list = (ms: Member[]) => ms.length
  ? `<ul>${ms.map((m) => `<li>${escapeHtml(m.full_name)} — ${escapeHtml(m.phone)} — expires ${prettyDate(m.expiry_date)}</li>`).join("")}</ul>`
  : "<p>None.</p>";

export async function runDailyCheck(db: SupabaseClient, today = todayKarachi()) {
  const report = await buildDailyReport(db, today);
  const reminders: { member: string; status: string }[] = [];

  for (const m of report.expiringIn2) {
    // Idempotent: unique(member_id, expiry_date, reminder_type). A re-run never emails twice.
    const { data: existing } = await db.from("reminder_logs").select("id,status")
      .eq("member_id", m.id).eq("expiry_date", m.expiry_date!).eq("reminder_type", "expiry_2day").maybeSingle();
    if (existing?.status === "sent") { reminders.push({ member: m.full_name, status: "already_sent" }); continue; }

    let result: { status: string; error?: string };
    if (!m.email) result = { status: "skipped", error: "Member has no email address" };
    else {
      const text = `Hi ${m.full_name}, your FORGE FITNESS membership expires on ${prettyDate(m.expiry_date)} (in 2 days). ` +
        `Visit us at ${GYM.address} (${GYM.timings}) or WhatsApp ${GYM.phoneDisplay} to renew. Keep forging.`;
      result = await sendEmail(m.email, "Your FORGE FITNESS membership expires in 2 days",
        emailShell("Membership expiring soon",
          `<p>Hi ${escapeHtml(m.full_name)},</p><p>Your membership expires on <strong>${prettyDate(m.expiry_date)}</strong> — that's in 2 days.</p>` +
          `<p>Drop by ${GYM.address} (${GYM.timings}) or WhatsApp us on ${GYM.phoneDisplay} to renew and keep your streak alive.</p>`), text);
    }
    await db.from("reminder_logs").upsert({
      member_id: m.id, expiry_date: m.expiry_date, reminder_type: "expiry_2day",
      status: result.status, error: result.error ?? null,
      sent_at: result.status === "sent" ? new Date().toISOString() : null,
    }, { onConflict: "member_id,expiry_date,reminder_type" });
    reminders.push({ member: m.full_name, status: result.status });
  }

  const payload = { ...report, expiringIn2: report.expiringIn2.map((m) => m.full_name), reminders };
  const { data: prior } = await db.from("report_logs").select("id,status")
    .eq("report_type", "daily").eq("period_key", today).maybeSingle();
  let adminEmailStatus = prior?.status === "sent" ? "already_sent" : "skipped";
  if (prior?.status !== "sent") {
    const text = `FORGE FITNESS daily report ${today}\nCollection today: ${pkr(report.collection)} (${report.paymentCount} payments)\n` +
      `Active: ${report.activeCount} · Pending joins: ${report.pendingCount} · Expired: ${report.expiredCount} · New today: ${report.newTodayCount}\n` +
      `Expiring in 2 days: ${report.expiringIn2.map((m) => m.full_name).join(", ") || "none"}`;
    const sent = await sendEmail(env.adminReportEmail, `FORGE FITNESS daily report — ${prettyDate(today)}`,
      emailShell(`Daily report · ${prettyDate(today)}`,
        `<p><strong>Collection today:</strong> ${pkr(report.collection)} (${report.paymentCount} payments)<br>` +
        `<strong>Active members:</strong> ${report.activeCount}<br><strong>Pending joins:</strong> ${report.pendingCount}<br>` +
        `<strong>Expired:</strong> ${report.expiredCount}<br><strong>New today:</strong> ${report.newTodayCount}</p>` +
        `<h3>Expiring in 2 days</h3>${list(report.expiringIn2)}<h3>Expiring within 7 days</h3>${list(report.expiring7)}`), text);
    adminEmailStatus = sent.status;
    await db.from("report_logs").upsert({
      report_type: "daily", period_key: today, status: sent.status, payload,
      error: sent.error ?? null, sent_at: sent.status === "sent" ? new Date().toISOString() : null,
    }, { onConflict: "report_type,period_key" });
  }
  return { date: today, collection: report.collection, reminders, adminEmailStatus };
}

export async function runMonthlySummary(db: SupabaseClient, key?: string) {
  const today = todayKarachi();
  // Default: the month that just ended.
  const period = key || monthKey(addDays(`${today.slice(0, 7)}-01`, -1));
  const pl = await profitLoss(db, period);
  const { data: prior } = await db.from("report_logs").select("id,status")
    .eq("report_type", "monthly").eq("period_key", period).maybeSingle();
  if (prior?.status === "sent") return { period, ...pl, emailStatus: "already_sent" };
  const text = `FORGE FITNESS ${period}: revenue ${pkr(pl.revenue)}, expenses ${pkr(pl.expenses)}, ${pl.profit >= 0 ? "profit" : "loss"} ${pkr(Math.abs(pl.profit))}.`;
  const sent = await sendEmail(env.adminReportEmail, `FORGE FITNESS monthly profit/loss — ${period}`,
    emailShell(`Monthly profit/loss · ${period}`,
      `<p><strong>Revenue:</strong> ${pkr(pl.revenue)} (${pl.paymentCount} payments)<br>` +
      `<strong>Expenses:</strong> ${pkr(pl.expenses)}<br>` +
      `<strong>${pl.profit >= 0 ? "Profit" : "Loss"}:</strong> ${pkr(Math.abs(pl.profit))}</p>` +
      `<p>Rent ${pkr(pl.byCategory.rent || 0)} · Salaries ${pkr(pl.byCategory.salaries || 0)} · Electricity ${pkr(pl.byCategory.electricity || 0)} · Other ${pkr(pl.byCategory.other || 0)}</p>`), text);
  await db.from("report_logs").upsert({
    report_type: "monthly", period_key: period, status: sent.status, payload: pl,
    error: sent.error ?? null, sent_at: sent.status === "sent" ? new Date().toISOString() : null,
  }, { onConflict: "report_type,period_key" });
  return { period, ...pl, emailStatus: sent.status };
}

export function cronAuthorized(req: Request): boolean {
  if (!env.cronSecret) return false; // fail closed
  const auth = req.headers.get("authorization") || "";
  return auth === `Bearer ${env.cronSecret}` || req.headers.get("x-cron-secret") === env.cronSecret;
}
