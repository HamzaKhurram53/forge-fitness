import Link from "next/link";
import BadgeIcon from "@/components/BadgeIcon";
import { attendanceStreak, visitsInMonth } from "@/lib/attendance";
import { BADGES } from "@/lib/badges";
import { memberState, monthKey, prettyDate, todayKarachi } from "@/lib/dates";
import { getMemberStats } from "@/lib/leaderboard";

export const dynamic = "force-dynamic";
import { FALLBACK_PLANS, GYM, pkr, whatsappLink } from "@/lib/config";
import { requireMember } from "@/lib/portal";
import { signOutPortal } from "./actions";

const dayDiff = (a: string, b: string) =>
  Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);

export default async function PortalDashboard() {
  const { member, payments, plans, announcements, attendance, gym } = await requireMember();
  const stats = await getMemberStats(member);
  const state = memberState(member);
  const plan = plans.find((p) => p.slug === member.plan_slug);
  const admission = plans.find((p) => p.slug === "admission");
  const admissionDue = !member.admission_paid ? (admission?.price_pkr ?? 3000) : 0;
  const ptPlan = plans.find((p) => p.slug === "personal_training")
    || FALLBACK_PLANS.find((p) => p.slug === "personal_training")!;
  const ptPrice = ptPlan.price_pkr;
  // A pending member who selected personal training owes it at joining, so
  // it is part of the amount due until they are activated.
  const ptDue = member.personal_training && member.status === "pending" ? ptPrice : 0;
  const amountDue = (plan?.price_pkr ?? 0) + admissionDue + ptDue;
  const renewalText = `Assalamualaikum FORGE FITNESS, this is ${member.full_name}. I would like to renew my ${plan?.name || member.plan_slug || "membership"}${member.expiry_date ? `, which expires on ${prettyDate(member.expiry_date)}` : ""}. Please confirm the amount due.`;

  // Membership countdown (start → expiry).
  const today = todayKarachi();
  const daysLeft = member.expiry_date ? dayDiff(today, member.expiry_date) : null;
  const totalDays = member.expiry_date ? Math.max(dayDiff(member.start_date, member.expiry_date), 1) : 1;
  const elapsedPct = member.expiry_date
    ? Math.min(Math.max(dayDiff(member.start_date, today) / totalDays, 0), 1) : 0;
  const ringR = 34;
  const ringC = 2 * Math.PI * ringR;

  // Attendance: today, streak, this month, calendar.
  const attended = new Set(attendance.dates);
  const checkedInToday = attended.has(today);
  const streak = attendanceStreak(attendance.dates, today);
  const month = monthKey(today);
  const monthVisits = visitsInMonth(attendance.dates, month);
  const [cy, cm] = month.split("-").map(Number);
  const daysInMonth = new Date(Date.UTC(cy, cm, 0)).getUTCDate();
  const firstWeekday = (new Date(Date.UTC(cy, cm - 1, 1)).getUTCDay() + 6) % 7; // Mon = 0
  const monthName = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" })
    .format(new Date(Date.UTC(cy, cm - 1, 1)));

  return (
    <main className="wrap" style={{ paddingTop: 24, paddingBottom: 48 }}>
      <p className="eyebrow">Member portal</p>
      <h1 style={{ fontSize: 32 }}>Assalamualaikum, {member.full_name.split(" ")[0]} <span className={`pill ${state}`}>{state}</span></h1>
      <p className="muted">
        {plan?.name || member.plan_slug || "—"} · {plan ? pkr(plan.price_pkr) : ""}
        {" · "}expires <strong>{prettyDate(member.expiry_date)}</strong>
        {" · "}admission {member.admission_paid ? "paid" : "not paid"}
      </p>
      {member.personal_training && (
        <p className="muted" style={{ marginTop: -6 }}>
          Personal training add-on · +{pkr(ptPrice)}
        </p>
      )}
      <div className="row">
        <Link className="btn ghost" href="/portal/profile">My profile</Link>
        <Link className="btn ghost" href="/portal/change-password">Change password</Link>
        <form action={signOutPortal}><button className="btn ghost">Sign out</button></form>
      </div>

      <section className="grid g2" style={{ alignItems: "start", marginTop: 18 }}>
        <div className="card">
          <h3>Membership countdown</h3>
          <div className="row" style={{ gap: 20 }}>
            <svg width="92" height="92" viewBox="0 0 92 92" role="img"
              aria-label={daysLeft === null ? "No expiry date" : `${Math.max(daysLeft, 0)} days remaining`}>
              <circle cx="46" cy="46" r={ringR} fill="none" stroke="var(--line)" strokeWidth="9" />
              <circle cx="46" cy="46" r={ringR} fill="none"
                stroke={state === "expired" ? "var(--bad)" : state === "expiring" ? "var(--warn)" : "var(--orange2)"}
                strokeWidth="9" strokeLinecap="round"
                strokeDasharray={ringC} strokeDashoffset={ringC * elapsedPct}
                transform="rotate(-90 46 46)" />
              <text x="46" y="44" textAnchor="middle" fill="var(--text)"
                fontSize="24" fontWeight="800" fontFamily="var(--mono)">
                {daysLeft === null ? "—" : Math.max(daysLeft, 0)}
              </text>
              <text x="46" y="62" textAnchor="middle" fill="var(--muted)" fontSize="10"
                fontFamily="var(--mono)" letterSpacing="1">DAYS LEFT</text>
            </svg>
            <div>
              <p style={{ marginTop: 0 }}>
                {state === "expired"
                  ? <>Expired <strong>{prettyDate(member.expiry_date)}</strong> — renew to keep training.</>
                  : daysLeft === 0
                    ? <>Expires <strong>today</strong> — renew at reception to stay active.</>
                    : daysLeft === null
                      ? <>No expiry date on your membership.</>
                      : <><strong>{daysLeft} day{daysLeft === 1 ? "" : "s"}</strong> left until {prettyDate(member.expiry_date)}.</>}
              </p>
              <p className="muted small" style={{ margin: 0 }}>
                Started {prettyDate(member.start_date)} · {plan?.name || member.plan_slug || "Membership"}
              </p>
              <div className="bar" style={{ marginTop: 12, minWidth: 180 }} aria-hidden="true">
                <i style={{ width: `${Math.round((1 - elapsedPct) * 100)}%` }} />
              </div>
            </div>
          </div>
        </div>

        <div className="card">
          <h3>Attendance</h3>
          {!attendance.available ? (
            <p className="muted">
              Attendance tracking is being set up. Soon you will scan the QR
              code at the entrance to check in, and your visits will show here.
            </p>
          ) : (
            <>
              <p style={{ marginTop: 0 }}>
                {checkedInToday
                  ? <><span className="pill active">checked in today</span></>
                  : <span className="muted">Not checked in yet today — scan the QR code at the entrance.</span>}
              </p>
              <div className="row" style={{ gap: 28 }}>
                <div><div className="stat">{streak}</div>
                  <p className="muted small" style={{ margin: 0 }}>day streak</p></div>
                <div><div className="stat">{monthVisits}</div>
                  <p className="muted small" style={{ margin: 0 }}>visit{monthVisits === 1 ? "" : "s"} this month</p></div>
              </div>
              <p className="muted small" style={{ marginBottom: 6 }}>{monthName}</p>
              <div className="attcal" role="img"
                aria-label={`${monthVisits} visit${monthVisits === 1 ? "" : "s"} in ${monthName}`}>
                {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
                  <span key={i} className="attcal-head">{d}</span>
                ))}
                {Array.from({ length: firstWeekday }, (_, i) => <span key={`b${i}`} />)}
                {Array.from({ length: daysInMonth }, (_, i) => {
                  const date = `${month}-${String(i + 1).padStart(2, "0")}`;
                  const cls = ["attcal-day",
                    attended.has(date) ? "attended" : "",
                    date === today ? "today" : "",
                    date > today ? "future" : "",
                  ].join(" ");
                  return <span key={date} className={cls}>{i + 1}</span>;
                })}
              </div>
              {attendance.dates.length === 0 && (
                <p className="muted small">No visits yet — scan the QR at the entrance to check in.</p>
              )}
            </>
          )}
        </div>
      </section>

      <section className="card" style={{ marginTop: 18 }}>
        <h3>My badges · {stats.badgesEarned} of {BADGES.length} earned</h3>
        <p className="muted">
          Earned by checking in and staying consistent. See where you stand on
          the <Link href="/#leaderboard">Forge leaderboard</Link>.
        </p>
        <div className="lb-my-badges">
          {BADGES.map((def) => {
            const b = stats.badges.find((x) => x.id === def.id)!;
            return (
              <div key={def.id} className={`lb-my-badge${b.earned ? " earned" : " locked"}`}>
                <span className="lb-my-badge-icon"><BadgeIcon id={def.id} size={28} /></span>
                <strong>{def.name}</strong>
                <span className="muted small">{def.criteria}</span>
                {b.earned ? (
                  <span className="lb-my-badge-date">
                    Earned{b.earnedDate ? ` ${prettyDate(b.earnedDate)}` : ""}
                  </span>
                ) : (
                  <>
                    <span className="bar lb-my-badge-bar" aria-hidden="true">
                      <i style={{ width: `${Math.round((b.progress / b.target) * 100)}%` }} />
                    </span>
                    <span className="muted small">{b.progressLabel}</span>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className="grid g2" style={{ alignItems: "start", marginTop: 18 }}>
        <div className="card">
          <h3>AI Coach</h3>
          <p className="muted">
            A personal weekly workout and nutrition plan built around your goal,
            schedule and attendance — saved here so you can track progress.
          </p>
          <p style={{ marginBottom: 0 }}>
            <Link className="btn" href="/portal/coach">Open AI Coach</Link>
          </p>
        </div>
        <div className="card">
          <h3>AI Form Check</h3>
          <p className="muted">
            Upload a photo of your lift and get a form score with corrections
            and coaching cues. Your photo is analysed and discarded, not stored.
          </p>
          <p style={{ marginBottom: 0 }}>
            <Link className="btn" href="/portal/form-check">Check my form</Link>
          </p>
        </div>
      </section>

      <section className="card" style={{ marginTop: 18 }}>
        <h3>Exercises &amp; nutrition</h3>
        <p className="muted">
          Best exercises for every muscle group, plus a calculator for your daily
          protein, carbs, fats and calories based on your weight, height and goal.
        </p>
        <p style={{ marginBottom: 0 }}>
          <Link className="btn" href="/#exercises">Open exercises &amp; nutrition</Link>
        </p>
      </section>

      <section className="grid g2" style={{ alignItems: "start", marginTop: 18 }}>
        <div className="card">
          <h3>Renewal</h3>
          {state === "expired" ? (
            <p>Your membership has expired. Renew at reception to reactivate it.</p>
          ) : state === "expiring" ? (
            <p>Your membership expires soon — renew before {prettyDate(member.expiry_date)} to keep it active.</p>
          ) : (
            <p>Your membership is active until {prettyDate(member.expiry_date)}.</p>
          )}
          <p><strong>Amount due on renewal: {pkr(amountDue)}</strong>
            <span className="muted small">
              {plan ? ` (${pkr(plan.price_pkr)} ${plan.name}` : ""}
              {admissionDue > 0 ? ` + ${pkr(admissionDue)} admission` : ""}
              {ptDue > 0 ? ` + ${pkr(ptDue)} personal training` : ""}
              {plan ? ")" : ""}
            </span></p>
          <p className="muted small">There is no online payment yet — pay at reception (cash, bank, Easypaisa, JazzCash or card) or message us on WhatsApp and we will confirm it.</p>
          <p><a className="btn" href={whatsappLink(renewalText)} target="_blank" rel="noreferrer">Request renewal on WhatsApp</a></p>
        </div>

        <div className="card">
          <h3>Gym timings</h3>
          <p><strong>{gym.timings}</strong><br />{gym.address}<br />{gym.phone}</p>
          <p className="muted small">Open 7 days — timings as above unless an announcement says otherwise.</p>
        </div>
      </section>

      {announcements.length > 0 && (
        <section className="card" style={{ marginTop: 18 }}>
          <h3>Announcements</h3>
          {announcements.map((a) => (
            <div key={a.id} style={{ marginTop: 12 }}>
              <strong>{a.title}</strong>
              <p className="muted" style={{ whiteSpace: "pre-wrap", marginTop: 4 }}>{a.body}</p>
              <p className="muted small">{prettyDate(a.created_at.slice(0, 10))}</p>
            </div>
          ))}
        </section>
      )}

      <section className="card" style={{ marginTop: 18 }}>
        <h3>Payment history</h3>
        {payments.length === 0 ? <p className="muted">No payments recorded yet. Pay at reception and it will show here.</p> : (
          <table><thead><tr><th>Date</th><th>Amount</th><th>Method</th><th>Covers</th></tr></thead>
            <tbody>{payments.map((p) => (
              <tr key={p.id}><td>{prettyDate(p.paid_at)}</td><td><strong>{pkr(p.amount_pkr)}</strong></td>
                <td>{p.method}</td><td className="muted small">{p.period_end ? `${prettyDate(p.period_start)} → ${prettyDate(p.period_end)}` : p.note || p.plan_slug}</td></tr>
            ))}</tbody></table>
        )}
        <p className="muted small">Total received: {pkr(payments.reduce((a, p) => a + p.amount_pkr, 0))}</p>
      </section>

      <p className="muted small" style={{ marginTop: 18 }}>
        Questions about your membership? WhatsApp {GYM.phoneDisplay} or ask at reception.
      </p>
    </main>
  );
}
