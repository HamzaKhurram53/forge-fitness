import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { PAYMENT_METHODS, pkr } from "@/lib/config";
import { memberState, prettyDate, todayKarachi } from "@/lib/dates";
import { getPlans, personalTrainingPrice } from "@/lib/data";
import type { Member, Payment } from "@/lib/types";
import { formatRoll } from "@/lib/roll";
import { recordPayment, updateMember } from "../../actions";
import SubmitButton from "@/components/SubmitButton";
import DeleteMemberForm from "@/components/DeleteMemberForm";
import PortalPasswordForm from "@/components/PortalPasswordForm";

export default async function MemberDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { db, profile } = await requireStaff();
  const [{ data: m }, { data: pays }, plans] = await Promise.all([
    db.from("members").select("*").eq("id", id).single(),
    db.from("payments").select("*").eq("member_id", id).order("paid_at", { ascending: false }),
    getPlans(db),
  ]);
  if (!m) notFound();
  const member = m as Member, payments = (pays || []) as Payment[];
  const state = memberState(member);
  const currentPlan = plans.find((p) => p.slug === member.plan_slug);
  const ptPrice = personalTrainingPrice(plans);
  const admissionPrice = plans.find((p) => p.slug === "admission")?.price_pkr ?? 3000;
  // A pending member who requested personal training owes plan + admission
  // (if unpaid) + PT at joining, so the fee form defaults to that total.
  // PT never extends membership expiry; the amount stays editable.
  const ptJoiningDue = member.personal_training && member.status === "pending";
  const defaultAmount = (currentPlan?.price_pkr || 7000)
    + (ptJoiningDue ? (member.admission_paid ? 0 : admissionPrice) + ptPrice : 0);
  const waPhone = member.phone.replace(/^0/, "92").replace(/^\+/, "");
  const wa = `https://wa.me/${waPhone}?text=${encodeURIComponent(
    `Assalamualaikum ${member.full_name}, this is FORGE FITNESS DHA Phase 3. Your membership ${member.expiry_date ? `expires on ${prettyDate(member.expiry_date)}` : "is due for renewal"} — shall we renew it?`)}`;

  return (
    <>
      <p className="small"><Link href="/admin/members">← Members</Link></p>
      <h1 style={{ fontSize: 32 }}>{member.full_name} <span className={`pill ${state}`}>{state}</span></h1>
      <p className="muted">Roll <strong>{formatRoll(member.roll_number)}</strong> · {member.phone}{member.email ? ` · ${member.email}` : " · no email (no automatic reminder possible)"}
        {" "}· {currentPlan?.name || member.plan_slug} · expires <strong>{prettyDate(member.expiry_date)}</strong>
        {" "}· admission {member.admission_paid ? "paid" : "not paid"} · via {member.source}
        {member.personal_training && <> · <strong>Personal training: requested</strong> (+{pkr(ptPrice)}) <span className="pill pt">PT</span></>}</p>
      <p><a className="btn ghost" href={wa} target="_blank" rel="noreferrer">WhatsApp renewal message</a></p>

      <section className="grid g2" style={{ alignItems: "start", marginTop: 18 }}>
        <form action={recordPayment.bind(null, member.id)} className="card">
          <h3>Record fee / renewal</h3>
          <p className="muted small">Saving this activates the member and extends expiry from whichever is later —
            today or the current expiry — so early renewals never lose days.</p>
          <label>Plan being paid for</label>
          <select name="plan_slug" defaultValue={member.plan_slug || "monthly"}>
            {plans.filter((p) => p.kind !== "admission").map((p) =>
              <option key={p.slug} value={p.slug}>{p.name} — {pkr(p.price_pkr)}{p.kind === "addon" ? " (does not extend membership)" : ""}</option>)}
          </select>
          <label>Amount received (PKR)</label>
          <input name="amount_pkr" type="number" min="1" required defaultValue={defaultAmount} />
          {ptJoiningDue && (
            <p className="muted small">Includes personal training: {pkr(currentPlan?.price_pkr || 7000)} plan
              {member.admission_paid ? "" : ` + ${pkr(admissionPrice)} admission`} + {pkr(ptPrice)} personal training.</p>
          )}
          <label>Method</label>
          <select name="method">{PAYMENT_METHODS.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}</select>
          <label>Date received</label><input name="paid_at" type="date" defaultValue={todayKarachi()} />
          <label><input type="checkbox" name="admission_paid" defaultChecked={member.admission_paid} style={{ width: "auto" }} /> Admission fee paid</label>
          <label>Note</label><input name="note" placeholder="e.g. Easypaisa ref, bank transfer, partial" />
          <SubmitButton pendingLabel="Saving payment…" style={{ marginTop: 16 }}>Save payment &amp; update expiry</SubmitButton>
        </form>

        <div className="card">
          <h3>Payment history</h3>
          {payments.length === 0 ? <p className="muted">No payments recorded yet.</p> : (
            <table><thead><tr><th>Date</th><th>Amount</th><th>Method</th><th>Covers</th></tr></thead>
              <tbody>{payments.map((p) => (
                <tr key={p.id}><td>{prettyDate(p.paid_at)}</td><td><strong>{pkr(p.amount_pkr)}</strong></td>
                  <td>{p.method}</td><td className="muted small">{p.period_end ? `${prettyDate(p.period_start)} → ${prettyDate(p.period_end)}` : p.note || p.plan_slug}</td></tr>
              ))}</tbody></table>
          )}
          <p className="muted small">Total received: {pkr(payments.reduce((a, p) => a + p.amount_pkr, 0))}</p>
        </div>
      </section>

      <form action={updateMember.bind(null, member.id)} className="card" style={{ marginTop: 18, maxWidth: 680 }}>
        <h3>Edit member</h3>
        <label>Full name</label><input name="full_name" defaultValue={member.full_name} required />
        <label>Phone</label><input name="phone" defaultValue={member.phone} required />
        <label>Email</label><input name="email" type="email" defaultValue={member.email || ""} />
        <label>Plan</label>
        <select name="plan_slug" defaultValue={member.plan_slug || "monthly"}>
          {plans.filter((p) => p.kind === "membership").map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}
        </select>
        <label>Status</label>
        <select name="status" defaultValue={member.status}>
          <option value="pending">pending</option><option value="active">active</option><option value="cancelled">cancelled</option>
        </select>
        <label>Start date</label><input name="start_date" type="date" defaultValue={member.start_date} />
        <label>Expiry date (manual override)</label><input name="expiry_date" type="date" defaultValue={member.expiry_date || ""} />
        <label><input type="checkbox" name="admission_paid" defaultChecked={member.admission_paid} style={{ width: "auto" }} /> Admission paid</label>
        <label><input type="checkbox" name="personal_training" defaultChecked={Boolean(member.personal_training)} style={{ width: "auto" }} /> Personal training add-on (+{pkr(ptPrice)})</label>
        <label>Notes</label><textarea name="notes" rows={2} defaultValue={member.notes || ""} />
        <SubmitButton className="btn ghost" pendingLabel="Saving…" style={{ marginTop: 14 }}>Save changes</SubmitButton>
      </form>

      {profile.role === "admin" && (
        <PortalPasswordForm memberId={member.id} rollNumber={member.roll_number} hasPortalLogin={Boolean(member.auth_user_id)} />
      )}

      {profile.role === "admin" && <DeleteMemberForm memberId={member.id} />}
    </>
  );
}
