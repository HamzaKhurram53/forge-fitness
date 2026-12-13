import Link from "next/link";
import ProfileForm from "@/components/ProfileForm";
import { memberState, prettyDate } from "@/lib/dates";
import { requireMember } from "@/lib/portal";
import { signOutPortal } from "../actions";

export const dynamic = "force-dynamic";

/**
 * Member profile/settings: edit own name + phone; email, plan, status and
 * expiry are read-only (email is tied to the auth login + reminders, plan
 * changes go through reception). Roll number is never shown in the portal.
 */
export default async function ProfilePage() {
  const { member, plans } = await requireMember();
  const plan = plans.find((p) => p.slug === member.plan_slug);
  const state = memberState(member);

  return (
    <main className="wrap" style={{ paddingTop: 24, paddingBottom: 48 }}>
      <p className="eyebrow">Member portal · Profile</p>
      <h1 style={{ fontSize: 32 }}>My profile</h1>
      <p><Link href="/portal" className="muted small">← Back to my portal</Link></p>

      <ProfileForm fullName={member.full_name} phone={member.phone} />

      <section className="card" style={{ maxWidth: 520, marginTop: 18 }}>
        <h3 style={{ marginTop: 0 }}>Membership</h3>
        <p style={{ marginTop: 0 }}>
          <span className={`pill ${state}`}>{state}</span>{" "}
          {plan?.name || member.plan_slug || "—"}
          {member.personal_training ? " · personal training add-on" : ""}
        </p>
        <p className="muted small" style={{ margin: 0 }}>
          Started {prettyDate(member.start_date)} · expires {prettyDate(member.expiry_date)} ·
          admission {member.admission_paid ? "paid" : "not paid"}
        </p>
        <p className="muted small">
          Email on file: {member.email || "none"} — to change your email or plan,
          please ask at reception (your email is linked to your portal login and
          expiry reminders).
        </p>
        <div className="row">
          <Link className="btn ghost" href="/portal/change-password">Change password</Link>
          <form action={signOutPortal}><button className="btn ghost">Sign out</button></form>
        </div>
      </section>
    </main>
  );
}
