import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { PAYMENT_METHODS, pkr } from "@/lib/config";
import { memberState, prettyDate, todayKarachi } from "@/lib/dates";
import { getPlans, personalTrainingPrice } from "@/lib/data";
import type { Member } from "@/lib/types";
import { formatRoll } from "@/lib/roll";
import { createMember } from "../actions";
import DeleteMemberForm from "@/components/DeleteMemberForm";
import AddMemberAmount from "@/components/AddMemberAmount";

export default async function Members({ searchParams }: { searchParams: Promise<{ q?: string; state?: string }> }) {
  const { db, profile } = await requireStaff();
  const isAdmin = profile.role === "admin";
  const { q = "", state = "" } = await searchParams;
  // Plans and members are independent — fetch them together.
  const [plans, { data }] = await Promise.all([
    getPlans(db),
    db.from("members").select("*").order("created_at", { ascending: false }).limit(1000),
  ]);
  const today = todayKarachi();
  let members = (data || []) as Member[];
  if (q) {
    const needle = q.toLowerCase();
    members = members.filter((m) => [m.full_name, m.phone, m.email || ""].join(" ").toLowerCase().includes(needle));
  }
  if (state) members = members.filter((m) => memberState(m, today) === state);
  const planName = (slug: string | null) => plans.find((p) => p.slug === slug)?.name || slug || "—";

  return (
    <>
      <h1 style={{ fontSize: 32 }}>Members <span className="muted small">({members.length})</span></h1>
      <form className="row" style={{ margin: "14px 0" }}>
        <input name="q" defaultValue={q} placeholder="Search name, phone or email" style={{ maxWidth: 320 }} />
        <select name="state" defaultValue={state} style={{ maxWidth: 190 }}>
          <option value="">All statuses</option>
          {["pending", "active", "expiring", "expired", "cancelled"].map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <button className="btn ghost">Filter</button>
        <a className="btn ghost" href="/api/export/members">Export CSV</a>
      </form>

      <div className="card" style={{ padding: 6, overflowX: "auto" }}>
        <table>
          <thead><tr><th>Roll</th><th>Member</th><th>Plan</th><th>Status</th><th>Start</th><th>Expiry</th><th>Source</th>{isAdmin && <th>Delete</th>}</tr></thead>
          <tbody>
            {members.map((m) => { const s = memberState(m, today); return (
              <tr key={m.id}>
                <td><strong>{formatRoll(m.roll_number)}</strong></td>
                <td><Link href={`/admin/members/${m.id}`}><strong>{m.full_name}</strong></Link><br />
                  <span className="muted small">{m.phone}{m.email ? ` · ${m.email}` : ""}</span></td>
                <td>{planName(m.plan_slug)}{m.personal_training && <> <span className="pill pt" title="Personal training requested">PT</span></>}</td>
                <td><span className={`pill ${s}`}>{s}</span></td>
                <td>{prettyDate(m.start_date)}</td><td>{prettyDate(m.expiry_date)}</td><td className="muted">{m.source}</td>
                {isAdmin && <td><DeleteMemberForm memberId={m.id} compact /></td>}
              </tr>); })}
            {members.length === 0 && <tr><td colSpan={isAdmin ? 8 : 7} className="muted">No members yet. Website joins appear here as pending, or add the first member below.</td></tr>}
          </tbody>
        </table>
      </div>

      <form action={createMember} className="card" id="add" style={{ marginTop: 20, maxWidth: 680 }}>
        <h3>Add a member at reception</h3>
        <label>Full name</label><input name="full_name" required />
        <label>Mobile / WhatsApp</label><input name="phone" required placeholder="03xx xxxxxxx" />
        <label>Email (for the 2-day reminder)</label><input name="email" type="email" />
        <label>Plan</label>
        <select name="plan_slug">{plans.filter((p) => p.kind === "membership").map((p) =>
          <option key={p.slug} value={p.slug}>{p.name} — {pkr(p.price_pkr)}</option>)}</select>
        <label>Start date</label><input name="start_date" type="date" defaultValue={today} required />
        <label><input type="checkbox" name="admission_paid" style={{ width: "auto" }} /> Admission fee paid ({pkr(plans.find((p) => p.kind === "admission")?.price_pkr ?? 3000)})</label>
        <label><input type="checkbox" name="personal_training" style={{ width: "auto" }} /> Add personal training (+{pkr(personalTrainingPrice(plans))})</label>
        <label><input type="checkbox" name="paid_now" defaultChecked style={{ width: "auto" }} /> Fee paid now — activate membership</label>
        <label>Amount received (PKR, plan + admission + personal training if taken together)</label>
        <AddMemberAmount
          plans={plans.filter((p) => p.kind === "membership").map((p) => ({ slug: p.slug, price_pkr: p.price_pkr }))}
          admissionPrice={plans.find((p) => p.kind === "admission")?.price_pkr ?? 3000}
          personalTrainingPrice={personalTrainingPrice(plans)}
        />
        <label>Payment method</label>
        <select name="method">{PAYMENT_METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}</select>
        <label>Notes</label><textarea name="notes" rows={2} />
        <button className="btn" style={{ marginTop: 16 }}>Add member</button>
        <p className="muted small">Expiry is calculated from the plan automatically, and the member syncs to Google Sheets when connected.</p>
      </form>
    </>
  );
}
