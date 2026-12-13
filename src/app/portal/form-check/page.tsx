import Link from "next/link";
import FormCheckForm from "@/components/FormCheckForm";
import FormCheckResultView from "@/components/FormCheckResultView";
import { getFormChecks, getFormChecksPage } from "@/lib/ai-features";
import HistoryControls from "@/components/HistoryControls";
import { prettyDate } from "@/lib/dates";
import { requireMember } from "@/lib/portal";
import { aiConfigured } from "@/lib/supabase";
import { formCheckFeedback } from "./actions";

export const dynamic = "force-dynamic";

/** AI Form Check: photo in → form score + corrections out. Photo not stored. */
export default async function FormCheckPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; feedback?: string; page?: string }>;
}) {
  const { member } = await requireMember();
  const sp = await searchParams;
  const q = (sp.q || "").slice(0, 60);
  const feedback = ["accurate", "not_accurate", "none"].includes(sp.feedback || "") ? sp.feedback! : "";
  const [latestList, history] = await Promise.all([
    getFormChecks(member.id, 1),
    getFormChecksPage(member.id, { q, feedback, page: Number(sp.page) || 1 }),
  ]);
  const latest = latestList[0];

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
        <HistoryControls basePath="/portal/form-check" q={q} feedback={feedback}
          page={history.page} pageCount={history.pageCount} total={history.total}
          searchLabel="Search by exercise"
          feedbackOptions={[{ value: "accurate", label: "Accurate" }, { value: "not_accurate", label: "Not accurate" }]} />
        {history.rows.length === 0 ? (
          <p className="muted">{q || feedback
            ? "No form checks match your search/filter. Clear the filter to see all checks."
            : "No form checks yet — upload your first photo above."}</p>
        ) : (
          <div className="card ai-tablewrap">
            <table>
              <thead><tr><th>Date</th><th>Exercise</th><th>Score</th><th>Confidence</th><th>Feedback</th></tr></thead>
              <tbody>
                {history.rows.map((c) => (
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
