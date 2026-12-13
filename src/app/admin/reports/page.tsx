import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { pkr } from "@/lib/config";
import { prettyDate, todayKarachi } from "@/lib/dates";
import { buildDailyReport } from "@/lib/reports";
import { integrationStatus } from "@/lib/supabase";

export default async function Reports() {
  const { db, profile } = await requireStaff();
  const admin = profile.role === "admin";
  const today = todayKarachi();
  // All five queries are independent (the payments query just needs today's
  // date) — run them together instead of the report first, then the rest.
  const [report, reminders, reports, logs, payments] = await Promise.all([
    buildDailyReport(db, today),
    admin ? db.from("reminder_logs").select("*,members(full_name)").order("created_at", { ascending: false }).limit(20) : Promise.resolve({ data: [] }),
    admin ? db.from("report_logs").select("*").order("created_at", { ascending: false }).limit(20) : Promise.resolve({ data: [] }),
    admin ? db.from("integration_logs").select("*").order("created_at", { ascending: false }).limit(30) : Promise.resolve({ data: [] }),
    db.from("payments").select("*,members(full_name)").eq("paid_at", today).order("created_at", { ascending: false }),
  ]);

  return (
    <>
      <h1 style={{ fontSize: 32 }}>Reports</h1>
      <section className="card" style={{ marginTop: 14 }}>
        <h3>Daily report · {prettyDate(report.date)}</h3>
        <p><strong>{pkr(report.collection)}</strong> collected in {report.paymentCount} payments ·
          {" "}{report.activeCount} active · {report.pendingCount} pending joins · {report.expiredCount} expired ·
          {" "}{report.newTodayCount} new today</p>
        <p className="muted small">This is the same report the 9 PM PKT cron emails to the admin. Members expiring in
          exactly 2 days get one reminder email each — re-running the cron never sends a duplicate.</p>
        <h4>Expiring in 2 days</h4>
        {report.expiringIn2.length === 0 ? <p className="muted">Nobody.</p> :
          report.expiringIn2.map((m) => <p key={m.id}><Link href={`/admin/members/${m.id}`}>{m.full_name}</Link>
            <span className="muted small"> {m.phone}{m.email ? ` · ${m.email}` : " · ⚠ no email, WhatsApp them"}</span></p>)}
        <h4>Today&apos;s payments</h4>
        {(payments.data || []).length === 0 ? <p className="muted">No fees recorded today yet.</p> : (
          <table><thead><tr><th>Member</th><th>Amount</th><th>Method</th><th>Plan</th></tr></thead>
            <tbody>{(payments.data as Record<string, unknown>[]).map((p) => (
              <tr key={String(p.id)}><td>{(p.members as { full_name?: string } | null)?.full_name || "—"}</td>
                <td>{pkr(Number(p.amount_pkr))}</td><td>{String(p.method)}</td><td>{String(p.plan_slug || "—")}</td></tr>))}
            </tbody></table>
        )}
        <div className="row" style={{ marginTop: 16 }}>
          <a className="btn ghost" href="/api/export/members">Members CSV</a>
          {admin && <><a className="btn ghost" href="/api/export/payments">Payments CSV</a>
            <a className="btn ghost" href="/api/export/expenses">Expenses CSV</a></>}
        </div>
      </section>

      <section className="card" style={{ marginTop: 18 }}>
        <h3>Connections</h3>
        {integrationStatus().map((i) => (
          <p key={i.name} className="small">{i.ok ? "✅" : "⚪"} <strong>{i.name}</strong> — <span className="muted">{i.hint}</span></p>
        ))}
        <p className="muted small">Email sends from Hamza&apos;s Gmail via an app password, so no domain is needed.
          Google Sheets is a readable copy; Supabase stays the source of truth.</p>
      </section>

      {admin && (
        <section className="grid g2" style={{ marginTop: 18, alignItems: "start" }}>
          <div className="card"><h3>Reminder &amp; report log</h3>
            {(reminders.data as Record<string, unknown>[] || []).map((r) => (
              <p key={String(r.id)} className="small">Reminder · {(r.members as { full_name?: string } | null)?.full_name} · expires {String(r.expiry_date)} · <strong>{String(r.status)}</strong>{r.error ? <span className="muted"> — {String(r.error)}</span> : null}</p>))}
            {(reports.data as Record<string, unknown>[] || []).map((r) => (
              <p key={String(r.id)} className="small">{String(r.report_type)} report {String(r.period_key)} · <strong>{String(r.status)}</strong>{r.error ? <span className="muted"> — {String(r.error)}</span> : null}</p>))}
            {!(reminders.data || []).length && !(reports.data || []).length && <p className="muted">No cron runs logged yet.</p>}
          </div>
          <div className="card"><h3>Integration log</h3>
            {(logs.data as Record<string, unknown>[] || []).length === 0 ? <p className="muted">Nothing logged yet.</p> :
              (logs.data as Record<string, unknown>[]).map((l) => (
                <p key={String(l.id)} className="small">{String(l.integration)} · {String(l.action)} · <strong>{String(l.status)}</strong>
                  {l.error ? <span className="muted"> — {String(l.error).slice(0, 140)}</span> : null}</p>))}
            <p className="muted small">Failed Sheet syncs show up here. Fix the credentials, then re-save the member to retry the sync.</p>
          </div>
        </section>
      )}
    </>
  );
}
