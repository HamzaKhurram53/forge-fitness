import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { attendanceTableMissing, checkinUrl } from "@/lib/attendance";
import { addDays, memberState, prettyDate, todayKarachi } from "@/lib/dates";
import type { Attendance, Member } from "@/lib/types";
import { formatRoll } from "@/lib/roll";
import EntranceQr from "@/components/EntranceQr";
import SubmitButton from "@/components/SubmitButton";
import { markPresent } from "./actions";

export const dynamic = "force-dynamic";

export default async function AttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; member?: string; msg?: string }>;
}) {
  const { db } = await requireStaff();
  const { q = "", member: memberId = "", msg = "" } = await searchParams;
  const today = todayKarachi();
  const yesterday = addDays(today, -1);
  const url = checkinUrl();

  const [{ data: memberRows }, attRes] = await Promise.all([
    db.from("members").select("*").order("full_name").limit(1000),
    db.from("attendance").select("*")
      .gte("attendance_date", addDays(today, -30))
      .order("checked_in_at", { ascending: false })
      .limit(2000),
  ]);
  const members = (memberRows || []) as Member[];
  const byId = new Map(members.map((m) => [m.id, m]));
  // Until migration 20261212000005 is run the table does not exist: show a
  // friendly setup state (QR still renders) instead of crashing.
  const tableReady = !attRes.error;
  const rows = (tableReady ? attRes.data || [] : []) as Attendance[];
  const todayRows = rows.filter((r) => r.attendance_date === today);
  const yesterdayCount = rows.filter((r) => r.attendance_date === yesterday).length;
  const checkedInToday = new Set(todayRows.map((r) => r.member_id));

  const needle = q.toLowerCase();
  const searchResults = (q
    ? members.filter((m) => [m.full_name, m.phone, m.email || "", m.roll_number, formatRoll(m.roll_number)].join(" ").toLowerCase().includes(needle))
    : members
  ).slice(0, 20);

  const selected = memberId ? byId.get(memberId) : undefined;
  const selectedRows = selected ? rows.filter((r) => r.member_id === selected.id) : [];
  const timeOf = (iso: string) => new Intl.DateTimeFormat("en-GB", {
    hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Karachi",
  }).format(new Date(iso));

  return (
    <>
      <h1 style={{ fontSize: 32 }}>Attendance</h1>
      <p className="muted">
        Members scan the entrance QR code to check in. The code is permanent —
        print the poster once and put it at the entrance for good.
      </p>
      {msg && <p className="success">{msg}</p>}
      {!tableReady && (
        <p className="notice">
          Attendance is being set up: the attendance table does not exist yet.
          Run migration <strong>20261212000005_attendance.sql</strong> in the
          Supabase SQL editor, then check-ins will start recording. The QR code
          below already points at the right place.
          {attRes.error && !attendanceTableMissing(attRes.error) ? ` (${attRes.error.message})` : ""}
        </p>
      )}

      <section className="grid g3" style={{ marginTop: 18 }}>
        <div className="card"><div className="stat">{todayRows.length}</div>
          <p className="muted small" style={{ margin: 0 }}>checked in today · {prettyDate(today)}</p></div>
        <div className="card"><div className="stat">{yesterdayCount}</div>
          <p className="muted small" style={{ margin: 0 }}>checked in yesterday</p></div>
        <div className="card"><div className="stat">{members.filter((m) => ["active", "expiring"].includes(memberState(m, today))).length}</div>
          <p className="muted small" style={{ margin: 0 }}>active members</p></div>
      </section>

      <section className="grid g2" style={{ alignItems: "start", marginTop: 18 }}>
        <div className="card print-poster">
          <h3 style={{ textAlign: "center" }}>Scan to check in</h3>
          <p className="muted small" style={{ textAlign: "center" }}>
            FORGE FITNESS · permanent entrance code — print once
          </p>
          {url ? <EntranceQr url={url} /> : (
            <p className="error">CRON_SECRET is not set, so the check-in code cannot be generated.</p>
          )}
          <p style={{ textAlign: "center", marginTop: 14 }} className="no-print">
            <button className="btn ghost" type="button" data-print-poster>Print poster</button>
          </p>
          <script dangerouslySetInnerHTML={{
            __html: "document.querySelector('[data-print-poster]')?.addEventListener('click',()=>window.print())",
          }} />
        </div>

        <div className="card">
          <h3>Checked in today ({todayRows.length})</h3>
          {todayRows.length === 0 ? (
            <p className="muted">Nobody yet today. Check-ins appear here as members scan the QR code.</p>
          ) : (
            <table><thead><tr><th>Member</th><th>Time</th><th>Via</th></tr></thead>
              <tbody>{todayRows.map((r) => {
                const m = byId.get(r.member_id);
                return (
                  <tr key={r.id}>
                    <td>{m ? <Link href={`/admin/attendance?member=${m.id}`}><strong>{m.full_name}</strong></Link> : "Former member"}
                      {m && <><br /><span className="muted small">{formatRoll(m.roll_number)}</span></>}</td>
                    <td>{timeOf(r.checked_in_at)}</td>
                    <td className="muted">{r.source === "qr" ? "QR scan" : "Reception"}</td>
                  </tr>
                );
              })}</tbody></table>
          )}
        </div>
      </section>

      <section className="card" style={{ marginTop: 18 }}>
        <h3>Mark present manually</h3>
        <form className="row" style={{ margin: "10px 0" }}>
          <input name="q" defaultValue={q} placeholder="Search name, phone, email or roll number" style={{ maxWidth: 360 }} />
          <button className="btn ghost">Search</button>
        </form>
        <table><thead><tr><th>Roll</th><th>Member</th><th>Status</th><th>Today</th><th></th></tr></thead>
          <tbody>{searchResults.map((m) => {
            const s = memberState(m, today);
            const present = checkedInToday.has(m.id);
            return (
              <tr key={m.id}>
                <td><strong>{formatRoll(m.roll_number)}</strong></td>
                <td><Link href={`/admin/attendance?member=${m.id}`}><strong>{m.full_name}</strong></Link>
                  <br /><span className="muted small">{m.phone}</span></td>
                <td><span className={`pill ${s}`}>{s}</span></td>
                <td>{present ? <span className="pill active">present</span> : <span className="muted small">not yet</span>}</td>
                <td>
                  <form action={markPresent}>
                    <input type="hidden" name="member_id" value={m.id} />
                    <input type="hidden" name="q" value={q} />
                    <SubmitButton className="btn ghost" pendingLabel="Marking…" disabled={present}>
                      {present ? "Present ✓" : "Mark present"}
                    </SubmitButton>
                  </form>
                </td>
              </tr>
            );
          })}</tbody></table>
        {searchResults.length === 0 && <p className="muted">No members match that search.</p>}
      </section>

      {selected && (
        <section className="card" style={{ marginTop: 18 }}>
          <h3>{selected.full_name} — last 30 days</h3>
          <p className="muted small">
            {formatRoll(selected.roll_number)} · {selectedRows.length} visit{selectedRows.length === 1 ? "" : "s"} in the last 30 days
            {" · "}<Link href={`/admin/members/${selected.id}`}>open member page</Link>
          </p>
          {selectedRows.length === 0 ? (
            <p className="muted">No attendance recorded in the last 30 days.</p>
          ) : (
            <table><thead><tr><th>Date</th><th>Time</th><th>Via</th></tr></thead>
              <tbody>{selectedRows.map((r) => (
                <tr key={r.id}>
                  <td>{prettyDate(r.attendance_date)}{r.attendance_date === today ? " (today)" : ""}</td>
                  <td>{timeOf(r.checked_in_at)}</td>
                  <td className="muted">{r.source === "qr" ? "QR scan" : "Reception"}</td>
                </tr>
              ))}</tbody></table>
          )}
        </section>
      )}
    </>
  );
}
