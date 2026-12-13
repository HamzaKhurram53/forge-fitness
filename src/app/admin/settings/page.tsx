import { requireStaff } from "@/lib/auth";
import { GYM, pkr } from "@/lib/config";
import { getPlans } from "@/lib/data";
import { integrationStatus } from "@/lib/supabase";
import { updatePlanPrice } from "../actions";

export default async function Settings() {
  const { db, profile } = await requireStaff("admin");
  const [plans, { data: profiles }] = await Promise.all([
    getPlans(db),
    db.from("profiles").select("id,email,full_name,role").order("created_at"),
  ]);

  return (
    <>
      <h1 style={{ fontSize: 32 }}>Settings</h1>
      <section className="grid g2" style={{ marginTop: 16, alignItems: "start" }}>
        <div className="card">
          <h3>Gym</h3>
          <p><strong>{GYM.name}</strong> — {GYM.tagline}<br />{GYM.address}<br />{GYM.timings}<br />
            {GYM.phoneDisplay}<br />Daily reports to {GYM.adminEmail}</p>
          <p className="muted small">These public details live in <code>src/lib/config.ts</code> (and the
            <code> settings</code> table seed) so the website still renders even if the database is down.
            Ask for a code change to update the address, phone or timings.</p>
          <h3 style={{ marginTop: 22 }}>Connections</h3>
          {integrationStatus().map((i) => (
            <p key={i.name} className="small">{i.ok ? "✅" : "⚪"} <strong>{i.name}</strong><br /><span className="muted">{i.hint}</span></p>
          ))}
        </div>

        <div className="card">
          <h3>Plan prices</h3>
          <p className="muted small">Changing a price updates the public website and new payments. Past payments keep the amount actually received.</p>
          {plans.map((p) => (
            <form key={p.slug} action={updatePlanPrice.bind(null, p.slug)} className="row" style={{ marginTop: 10 }}>
              <span style={{ flex: 1, minWidth: 150 }}><strong>{p.name}</strong><br />
                <span className="muted small">{p.duration_months ? `${p.duration_months} month(s)` : p.kind} · now {pkr(p.price_pkr)}</span></span>
              <input name="price_pkr" type="number" min="0" defaultValue={p.price_pkr} style={{ maxWidth: 140 }} />
              <button className="btn ghost">Save</button>
            </form>
          ))}
        </div>
      </section>

      <section className="card" style={{ marginTop: 18 }}>
        <h3>Logins</h3>
        <p className="muted">Right now this is a single-admin gym: <strong>{profile.email}</strong>. No reception
          login is required. The role system is already built for later — a reception login can add members and
          record fees but is blocked from expenses and profit/loss in the app <em>and</em> in the database (RLS).</p>
        <table><thead><tr><th>Email</th><th>Name</th><th>Role</th></tr></thead>
          <tbody>{(profiles || []).map((p: Record<string, unknown>) => (
            <tr key={String(p.id)}><td>{String(p.email)}</td><td>{String(p.full_name || "—")}</td><td>{String(p.role)}</td></tr>))}
          </tbody></table>
        <p className="muted small" style={{ marginTop: 12 }}>To add staff later: Supabase dashboard → Authentication →
          Add user, then run the profile insert in <code>supabase/README.md</code> with role <code>reception</code>.
          There is deliberately no public sign-up.</p>
      </section>
    </>
  );
}
