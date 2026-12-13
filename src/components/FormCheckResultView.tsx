import type { FormCheckResultT } from "@/lib/ai-features";

/** Designed presentation of an AI Form Check result. */
export default function FormCheckResultView({ result }: { result: FormCheckResultT }) {
  return (
    <div className="ai-plan">
      <div className="card ai-scorecard">
        <div className="ai-score" aria-label={`Form score ${result.overallScore} out of 10`}>
          <span className="stat">{result.overallScore}</span>
          <span className="muted small">/ 10</span>
        </div>
        <div>
          <h4 style={{ marginBottom: 4 }}>{result.exerciseDetected}</h4>
          <span className={`pill ${result.confidence === "high" ? "active" : result.confidence === "medium" ? "pending" : "expired"}`}>
            {result.confidence} confidence
          </span>
        </div>
      </div>

      <div className="grid g2" style={{ alignItems: "start", marginTop: 16 }}>
        {result.whatsGood.length > 0 && (
          <div className="card">
            <h4>What looks good</h4>
            <ul className="ai-list">
              {result.whatsGood.map((t, i) => <li key={i}>{t}</li>)}
            </ul>
          </div>
        )}
        {result.corrections.length > 0 && (
          <div className="card">
            <h4>Fix these</h4>
            <ul className="ai-list">
              {result.corrections.map((c, i) => (
                <li key={i}>
                  <strong>{c.issue}</strong>
                  <div>{c.fix}</div>
                  {c.cue && <div className="ai-cue">Cue: “{c.cue}”</div>}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {result.safetyWarnings.length > 0 && (
        <div className="notice" style={{ marginTop: 16 }}>
          <strong>Safety:</strong>
          <ul className="ai-list" style={{ marginBottom: 0 }}>
            {result.safetyWarnings.map((t, i) => <li key={i}>{t}</li>)}
          </ul>
        </div>
      )}
      <p className="muted small" style={{ marginTop: 12 }}>{result.disclaimer}</p>
    </div>
  );
}
