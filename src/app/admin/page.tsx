import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { pkr } from "@/lib/config";
import { monthKey, prettyDate, todayKarachi } from "@/lib/dates";
import { profitLoss } from "@/lib/data";
import { buildDailyReport } from "@/lib/reports";
import { integrationStatus } from "@/lib/supabase";

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  const { db, profile } = await requireStaff();
  const { denied } = await searchParams;
  const today = todayKarachi();
  // The daily report and the month profit/loss are independent — run them
  // together instead of one after the other.
  const [report, pl] = await Promise.all([
    buildDailyReport(db, today),
    profile.role === "admin" ? profitLoss(db, monthKey(today)) : Promise.resolve(null),
  ]);
  const missing = integrationStatus().filter((i) => !i.ok);

  return (
    <>
      <p className="eyebrow">{prettyDate(today)} · Asia/Karachi</p>
      <h1 style={{ fontSize: 34 }}>Assalamualaikum{profile.full_name ? `, ${profile.full_name.split(" ")[0]}` : ""}</h1>
      {denied && <p className="error">That section is admin-only. Reception logins cannot view expenses or profit/loss.</p>}
      <section className="grid g3" style={{ marginTop: 18 }}>
        <div className="card"><p className="muted small">Collected today</p><p className="stat">{pkr(report.collection)}</p><p className="muted small">{report.paymentCount} payments</p></div>
        <div className="card"><p className="muted small">Active members</p><p className="stat">{report.activeCount}</p><p className="muted small">{report.newTodayCount} new today</p></div>
        <div className="card"><p className="muted small">Pending joins</p><p className="stat">{report.pendingCount}</p><p className="small"><Link href="/admin/members?state=pending">Review website joins →</Link></p></div>
        <div className="card"><p className="muted small">Expiring in 7 days</p><p className="stat">{report.expiring7.length}</p><p className="muted small">{report.expiringIn2.length} expire in exactly 2 days</p></div>
        <div className="card"><p className="muted small">Expired</p><p className="stat">{report.expiredCount}</p><p className="small"><Link href="/admin/members?state=expired">Chase renewals →</Link></p></div>
        {pl && (
          <div className="card"><p className="muted small">This month {pl.profit >= 0 ? "profit" : "loss"}</p>
            <p className="stat" style={{ color: pl.profit >= 0 ? "var(--ok)" : "var(--bad)" }}>{pkr(Math.abs(pl.profit))}</p>
            <p className="muted small">{pkr(pl.revenue)} in · {pkr(pl.expenses)} out</p></div>
        )}
      </section>

      <section className="grid g2" style={{ marginTop: 18, alignItems: "start" }}>
        <div className="card">
          <h3>Needs attention</h3>
          {report.expiring7.length === 0 && report.pending.length === 0
            ? <p className="muted">Nothing expiring this week and no pending joins. Clean floor.</p> : null}
          {report.pending.slice(0, 6).map((m) => (
            <p key={m.id}><span className="pill pending">pending</span>{" "}
              <Link href={`/admin/members/${m.id}`}>{m.full_name}</Link> <span className="muted small">{m.phone} · {m.plan_slug} · starts {prettyDate(m.start_date)}</span></p>
          ))}
          {report.expiring7.map((m) => (
            <p key={m.id}><span className="pill expiring">expiring</span>{" "}
              <Link href={`/admin/members/${m.id}`}>{m.full_name}</Link> <span className="muted small">{m.phone} · expires {prettyDate(m.expiry_date)}</span></p>
          ))}
          <p style={{ marginTop: 14 }}><Link className="btn" href="/admin/members#add">Add a member</Link></p>
        </div>
        <div className="card">
          <h3>Automation status</h3>
          {integrationStatus().map((i) => (
            <p key={i.name} className="small">{i.ok ? "✅" : "⚪"} <strong>{i.name}</strong><br /><span className="muted">{i.hint}</span></p>
          ))}
          {missing.length > 0 && <p className="muted small">Unconnected items are logged as skipped in Reports — nothing fails silently. Daily check runs 9 PM PKT via Vercel Cron.</p>}
        </div>
      </section>
    </>
  );
}
