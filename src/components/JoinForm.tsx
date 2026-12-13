"use client";
import { useEffect, useMemo, useState } from "react";
import { FALLBACK_PLANS, pkr, whatsappLink, type Plan } from "@/lib/config";
import { addMonths, prettyDate } from "@/lib/dates";

export default function JoinForm({ plans, today }: { plans: Plan[]; today: string }) {
  const memberships = plans.filter((p) => p.kind === "membership");
  const admission = plans.find((p) => p.slug === "admission") || FALLBACK_PLANS[0];
  const ptPlan = plans.find((p) => p.slug === "personal_training")
    || FALLBACK_PLANS.find((p) => p.slug === "personal_training")!;
  const [planSlug, setPlanSlug] = useState("monthly");
  const [personalTraining, setPersonalTraining] = useState(false);
  const [start, setStart] = useState(today);
  // The homepage is cached for an hour, so the `today` it was rendered with
  // can be yesterday just after midnight. Never offer a past start date.
  useEffect(() => {
    const todayLocal = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Karachi" });
    if (todayLocal > start) setStart(todayLocal);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [state, setState] = useState<{ kind: "idle" | "busy" | "ok" | "err"; msg?: string }>({ kind: "idle" });
  const plan = memberships.find((p) => p.slug === planSlug) || memberships[0];
  const expiry = useMemo(
    () => (plan?.duration_months && start ? addMonths(start, plan.duration_months) : null),
    [plan, start],
  );

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const payload = {
      full_name: String(f.get("full_name") || ""), phone: String(f.get("phone") || ""),
      email: String(f.get("email") || ""), plan_slug: planSlug, start_date: start,
      personal_training: personalTraining,
      website: String(f.get("website") || ""), // honeypot
    };
    setState({ kind: "busy" });
    try {
      const res = await fetch("/api/join", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not submit. Please WhatsApp us instead.");
      setState({ kind: "ok", msg: data.message });
      form.reset(); setStart(today); setPersonalTraining(false);
    } catch (err) {
      setState({ kind: "err", msg: err instanceof Error ? err.message : "Something went wrong." });
    }
  }

  const ptDue = personalTraining ? ptPlan.price_pkr : 0;
  const totalDue = (plan?.price_pkr || 0) + admission.price_pkr + ptDue;
  const wa = whatsappLink(`Assalamualaikum FORGE FITNESS, I want to join the ${plan?.name} plan (${pkr(plan?.price_pkr || 0)} + ${pkr(admission.price_pkr)} admission${personalTraining ? ` + ${pkr(ptPlan.price_pkr)} personal training` : ""}).`);
  return (
    <form onSubmit={submit} className="card" aria-label="Join FORGE FITNESS">
      <h3>Start your membership</h3>
      <p className="muted small">Send this and we will confirm your membership at the gym. Payment is taken at reception — cash, bank, Easypaisa, JazzCash or card.</p>
      <label htmlFor="full_name">Full name</label>
      <input id="full_name" name="full_name" required minLength={2} maxLength={80} autoComplete="name" />
      <label htmlFor="phone">Mobile / WhatsApp</label>
      <input id="phone" name="phone" required inputMode="tel" placeholder="03xx xxxxxxx" autoComplete="tel" />
      <label htmlFor="email">Email (for renewal reminders)</label>
      <input id="email" name="email" type="email" required autoComplete="email" />
      <label htmlFor="plan">Plan</label>
      <select id="plan" value={planSlug} onChange={(e) => setPlanSlug(e.target.value)}>
        {memberships.map((p) => <option key={p.slug} value={p.slug}>{p.name} — {pkr(p.price_pkr)}</option>)}
      </select>
      <label htmlFor="start">Start date</label>
      <input id="start" type="date" value={start} min={today} onChange={(e) => setStart(e.target.value)} required />
      <label>
        <input type="checkbox" checked={personalTraining} onChange={(e) => setPersonalTraining(e.target.checked)} style={{ width: 19, height: 19, accentColor: "#e86a17", verticalAlign: "-4px" }} />
        {" "}Add personal training (+{pkr(ptPlan.price_pkr)})
      </label>
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: "absolute", left: -9999 }} />
      <p><strong>Due at joining: {pkr(totalDue)}</strong>
        <span className="muted small"> ({pkr(plan?.price_pkr || 0)} plan + {pkr(admission.price_pkr)} admission{personalTraining ? ` + ${pkr(ptPlan.price_pkr)} personal training` : ""})
        {expiry ? <> · membership runs to {prettyDate(expiry)}</> : null}</span></p>
      {state.kind === "ok" && <p className="success">{state.msg}</p>}
      {state.kind === "err" && <p className="error">{state.msg}</p>}
      <div className="row">
        <button className="btn" disabled={state.kind === "busy"}>{state.kind === "busy" ? "Sending…" : "Join FORGE FITNESS"}</button>
        <a className="btn ghost" href={wa} target="_blank" rel="noreferrer">WhatsApp instead</a>
      </div>
    </form>
  );
}
