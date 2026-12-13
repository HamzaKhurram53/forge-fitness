import Image from "next/image";
import Link from "next/link";
import { attendanceStreak, getMemberAttendance, validCheckinToken, visitsInMonth } from "@/lib/attendance";
import { GYM, whatsappLink } from "@/lib/config";
import { monthKey, prettyDate, todayKarachi } from "@/lib/dates";
import { supabaseServer, supabaseService } from "@/lib/supabase";
import type { Member } from "@/lib/types";
import CheckinLoginForm from "@/components/CheckinLoginForm";
import SubmitButton from "@/components/SubmitButton";
import { checkInSignedIn } from "./actions";

export const dynamic = "force-dynamic";

/**
 * Entrance QR landing page. The permanent token proves presence at the gym;
 * identity is the member's portal session. No roll number is shown once a
 * member is signed in.
 */
export default async function CheckinPage({
  searchParams,
}: {
  searchParams: Promise<{ t?: string; result?: string }>;
}) {
  const { t = "", result = "" } = await searchParams;
  const tokenDate = validCheckinToken(t);
  const today = todayKarachi();

  let member: Member | null = null;
  const db = await supabaseServer();
  const service = supabaseService();
  if (db && service) {
    const { data: { user } } = await db.auth.getUser();
    if (user) {
      const { data } = await service.from("members").select("*").eq("auth_user_id", user.id).single();
      member = (data as Member) || null;
    }
  }

  const attendance = member ? await getMemberAttendance(member.id) : null;
  const streak = attendance ? attendanceStreak(attendance.dates, today) : 0;
  const monthVisits = attendance ? visitsInMonth(attendance.dates, monthKey(today)) : 0;
  const firstName = member?.full_name.split(" ")[0];

  return (
    <main className="wrap" style={{ maxWidth: 480, paddingTop: 40, paddingBottom: 56, textAlign: "center" }}>
      <Image src="/logo.jpg" alt="FORGE FITNESS" width={96} height={96}
        style={{ borderRadius: 14, margin: "0 auto" }} />
      <p className="eyebrow" style={{ marginTop: 16 }}>Attendance check-in</p>

      {!tokenDate || result === "expired-code" ? (
        <>
          <h1 style={{ fontSize: 30 }}>Scan the entrance code</h1>
          <p className="muted">
            This check-in link is not valid. Please scan the QR code at the
            gym entrance.
          </p>
          <p><Link className="btn ghost" href="/portal">Open member portal</Link></p>
        </>
      ) : result === "marked" || result === "already" ? (
        <>
          <div className="checkin-tick" aria-hidden="true">✓</div>
          <h1 style={{ fontSize: 30 }}>
            {result === "marked" ? `Welcome${firstName ? `, ${firstName}` : ""}!` : "Already checked in today"}
          </h1>
          <p className="muted">
            {result === "marked"
              ? `Attendance marked for ${prettyDate(today)}. Have a great workout.`
              : "Your attendance for today is already recorded. Have a great workout."}
          </p>
          {attendance?.available && (
            <div className="grid g2" style={{ marginTop: 18, textAlign: "left" }}>
              <div className="card"><div className="stat">{streak}</div>
                <p className="muted small" style={{ margin: 0 }}>day streak</p></div>
              <div className="card"><div className="stat">{monthVisits}</div>
                <p className="muted small" style={{ margin: 0 }}>visit{monthVisits === 1 ? "" : "s"} this month</p></div>
            </div>
          )}
          {member?.must_change_password && (
            <p className="notice" style={{ marginTop: 18, textAlign: "left" }}>
              You are still on the temporary password.{" "}
              <Link href="/portal/change-password">Set your own password</Link> to keep your portal safe.
            </p>
          )}
          <p style={{ marginTop: 18 }}><Link className="btn ghost" href="/portal">Open member portal</Link></p>
        </>
      ) : result === "setup" ? (
        <>
          <h1 style={{ fontSize: 30 }}>Attendance is being set up</h1>
          <p className="muted">
            The attendance system is not switched on yet — please let reception
            know you are here today, and try the QR code again next visit.
          </p>
        </>
      ) : result.startsWith("blocked-") ? (
        <>
          <h1 style={{ fontSize: 30 }}>
            {result === "blocked-expired" ? "Membership expired"
              : result === "blocked-pending" ? "Membership not active yet"
              : "Membership not active"}
          </h1>
          <p className="muted">
            {result === "blocked-expired"
              ? `Your membership expired${member?.expiry_date ? ` on ${prettyDate(member.expiry_date)}` : ""}. Renew at reception to check in and keep training.`
              : result === "blocked-pending"
                ? "Your membership is pending payment. Please pay at reception and we will activate it straight away."
                : "Your membership is not active. Please speak to reception."}
          </p>
          <p>
            <a className="btn" href={whatsappLink(`Assalamualaikum FORGE FITNESS, this is ${member?.full_name || "a member"}. I would like to renew my membership.`)}
              target="_blank" rel="noreferrer">Renew on WhatsApp</a>
          </p>
          <p className="muted small">Or call us on {GYM.phoneDisplay}.</p>
        </>
      ) : result === "error" ? (
        <>
          <h1 style={{ fontSize: 30 }}>Could not check in</h1>
          <p className="muted">Something went wrong marking your attendance. Please let reception know you are here.</p>
        </>
      ) : member ? (
        <>
          <h1 style={{ fontSize: 30 }}>Assalamualaikum, {firstName}</h1>
          <p className="muted">Tap below to mark your attendance for {prettyDate(today)}.</p>
          <form action={checkInSignedIn.bind(null, t)}>
            <SubmitButton pendingLabel="Checking in…" style={{ width: "100%", padding: "16px 20px", fontSize: 16 }}>
              ✓ Check in for today
            </SubmitButton>
          </form>
          <p className="muted small" style={{ marginTop: 14 }}>
            Not you? <Link href="/portal">Open the portal</Link> and sign out first.
          </p>
        </>
      ) : (
        <>
          <h1 style={{ fontSize: 30 }}>Check in</h1>
          <p className="muted">
            Sign in with your roll number and password to mark today&apos;s attendance.
            Next time, this phone will remember you and check-in is one tap.
          </p>
          <CheckinLoginForm token={t} />
        </>
      )}
    </main>
  );
}
