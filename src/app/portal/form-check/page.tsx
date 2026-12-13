import Link from "next/link";
import FormCheckForm from "@/components/FormCheckForm";
import FormCheckResultView from "@/components/FormCheckResultView";
import { getFormChecks } from "@/lib/ai-features";
import { prettyDate } from "@/lib/dates";
import { requireMember } from "@/lib/portal";
import { aiConfigured } from "@/lib/supabase";
import { formCheckFeedback } from "./actions";

export const dynamic = "force-dynamic";

/** AI Form Check: photo in → form score + corrections out. Photo not stored. */
export default async function FormCheckPage() {
  const { member } = await requireMember();
  const history = await getFormChecks(member.id);
  const latest = history[0];

  return (
    <main className="wrap" style={{ paddingTop: 24, paddingBottom: 48 }}>
      <p className="eyebrow">Member portal · AI Form Check</p>
      <h1 style={{ fontSize: 32 }}>AI Form Check</h1>
      <p className="muted" style={{ maxWidth: 720 }}>
        Upload a photo of your lift and get a form score with specific
        corrections and coaching cues. Your photo is analysed and discarded —
        only the result is saved here.
      </p>
      <p><Link href="/portal" className="muted small">← Back to my portal</Link></p>

      {!aiConfigured() && (
        <p className="notice">AI Form Check is being set up — please check back soon. Your past checks (if any) are still shown below.</p>
      )}

      <FormCheckForm />

      {latest && (
        <section style={{ marginTop: 28 }} aria-label="Latest saved form check">
          <h2>Latest saved check</h2>
          <p className="muted small">
            {latest.exercise} · {prettyDate(latest.created_at.slice(0, 10))}
            {latest.feedback && <> · your feedback: {latest.feedback === "accurate" ? "accurate" : "not accurate"}</>}
          </p>
          <FormCheckResultView result={latest.result} />
          {!latest.feedback && (
            <form action={formCheckFeedback} className="ai-feedback">
              <input type="hidden" name="checkId" value={latest.id} />
              <span className="muted small">Was this accurate?</span>
              <button className="btn ghost" name="feedback" value="accurate" type="submit">Accurate</button>
              <button className="btn ghost" name="feedback" value="not_accurate" type="submit">Not accurate</button>
            </form>
          )}
        </section>
      )}

      <section style={{ marginTop: 28 }} aria-label="Form check history">
        <h2>History</h2>
        {history.length === 0 ? (
          <p className="muted">No form checks yet — upload your first photo above.</p>
        ) : (
          <div className="card ai-tablewrap">
            <table>
              <thead><tr><th>Date</th><th>Exercise</th><th>Score</th><th>Confidence</th><th>Feedback</th></tr></thead>
              <tbody>
                {history.map((c) => (
                  <tr key={c.id}>
                    <td>{prettyDate(c.created_at.slice(0, 10))}</td>
                    <td>{c.exercise}</td>
                    <td className="mono">{c.result.overallScore}/10</td>
                    <td style={{ textTransform: "capitalize" }}>{c.result.confidence}</td>
                    <td>{c.feedback === "accurate" ? "Accurate" : c.feedback === "not_accurate" ? "Not accurate" : "—"}</td>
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
