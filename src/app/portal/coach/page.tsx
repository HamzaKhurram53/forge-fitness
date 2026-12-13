import Link from "next/link";
import CoachForm from "@/components/CoachForm";
import CoachPlanView from "@/components/CoachPlanView";
import { getCoachPlans } from "@/lib/ai-features";
import { prettyDate } from "@/lib/dates";
import { requireMember } from "@/lib/portal";
import { aiConfigured } from "@/lib/supabase";
import { coachPlanFeedback } from "./actions";

export const dynamic = "force-dynamic";

const goalLabel = (g: string) => g.replace(/_/g, " ");

/** AI Coach: personalised workout + nutrition plans, saved to history. */
export default async function CoachPage() {
  const { member } = await requireMember();
  const history = await getCoachPlans(member.id);
  const latest = history[0];

  return (
    <main className="wrap" style={{ paddingTop: 24, paddingBottom: 48 }}>
      <p className="eyebrow">Member portal · AI Coach</p>
      <h1 style={{ fontSize: 32 }}>AI Coach</h1>
      <p className="muted" style={{ maxWidth: 720 }}>
        Tell the coach your goal and schedule. It builds a weekly training and
        nutrition plan around your membership and attendance, and saves every
        plan here so you can track your progress.
      </p>
      <p><Link href="/portal" className="muted small">← Back to my portal</Link></p>

      {!aiConfigured() && (
        <p className="notice">AI Coach is being set up — please check back soon. Your saved plans (if any) are still shown below.</p>
      )}

      <CoachForm />

      <p className="muted small" style={{ marginTop: 14 }}>
        General fitness information only — not medical advice. If you have pain
        or a medical condition, see a doctor and ask a FORGE trainer before
        training heavy.
      </p>

      {latest && (
        <section style={{ marginTop: 28 }} aria-label="Latest saved plan">
          <h2>Latest saved plan</h2>
          <p className="muted small">
            {goalLabel(latest.inputs.goal)} · {latest.inputs.daysPerWeek} days/week ·{" "}
            {prettyDate(latest.created_at.slice(0, 10))}
            {latest.feedback && <> · your feedback: {latest.feedback === "fits" ? "fits me" : "not quite"}</>}
          </p>
          <CoachPlanView plan={latest.plan} />
          {!latest.feedback && (
            <form action={coachPlanFeedback} className="ai-feedback">
              <input type="hidden" name="planId" value={latest.id} />
              <span className="muted small">Does this plan fit you?</span>
              <button className="btn ghost" name="feedback" value="fits" type="submit">This plan fits me</button>
              <button className="btn ghost" name="feedback" value="not_quite" type="submit">Not quite</button>
            </form>
          )}
        </section>
      )}

      <section style={{ marginTop: 28 }} aria-label="Plan history">
        <h2>Plan history</h2>
        {history.length === 0 ? (
          <p className="muted">No plans yet — generate your first plan above.</p>
        ) : (
          <div className="card ai-tablewrap">
            <table>
              <thead><tr><th>Date</th><th>Goal</th><th>Days/week</th><th>Calories</th><th>Feedback</th></tr></thead>
              <tbody>
                {history.map((p) => (
                  <tr key={p.id}>
                    <td>{prettyDate(p.created_at.slice(0, 10))}</td>
                    <td style={{ textTransform: "capitalize" }}>{goalLabel(p.inputs.goal)}</td>
                    <td className="mono">{p.inputs.daysPerWeek}</td>
                    <td className="mono">{Math.round(p.plan.nutrition.calories)} kcal</td>
                    <td>{p.feedback === "fits" ? "Fits me" : p.feedback === "not_quite" ? "Not quite" : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
