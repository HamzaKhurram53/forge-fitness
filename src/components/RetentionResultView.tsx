import { memberWhatsappLink } from "@/lib/config";
import type { RetentionResultT } from "@/lib/ai-features";

export interface RetentionMemberInfo {
  phone: string;
  state: string;
  daysSinceLastCheckin: number | null;
  visitsLast30: number;
  visitsPrev30: number;
  daysToExpiry: number | null;
}

/** At-risk cards with WhatsApp deep links (phone from DB, never from AI). */
export default function RetentionResultView({
  result, members,
}: {
  result: RetentionResultT;
  members: Record<string, RetentionMemberInfo>;
}) {
  return (
    <div className="ai-plan">
      <p className="ai-summary">{result.summary}</p>
      {result.atRisk.length === 0 ? (
        <p className="success">No members flagged — everyone looks engaged. Keep it up.</p>
      ) : (
        <div className="grid g2" style={{ alignItems: "start" }}>
          {result.atRisk.map((r) => {
            const info = members[r.memberId];
            return (
              <div className="card ai-risk" key={r.memberId}>
                <div className="row" style={{ justifyContent: "space-between" }}>
                  <h4 style={{ margin: 0 }}>{r.name}</h4>
                  <span className={`pill ${r.riskLevel === "high" ? "expired" : r.riskLevel === "medium" ? "pending" : "active"}`}>
                    {r.riskLevel} risk
                  </span>
                </div>
                {info && (
                  <p className="muted small" style={{ margin: "8px 0" }}>
                    {info.state} · last check-in{" "}
                    {info.daysSinceLastCheckin === null ? "never" : `${info.daysSinceLastCheckin} day(s) ago`}
                    {" · "}visits {info.visitsPrev30} → {info.visitsLast30} (prev/last 30 days)
                    {info.daysToExpiry !== null && <> · expiry in {info.daysToExpiry} day(s)</>}
                  </p>
                )}
                <ul className="ai-list">
                  {r.reasons.map((reason, i) => <li key={i}>{reason}</li>)}
                </ul>
                <p style={{ margin: "10px 0" }}><strong>Suggested action:</strong> {r.suggestedAction}</p>
                <div className="ai-wa-preview">{r.whatsappMessage}</div>
                {info?.phone && (
                  <p style={{ marginBottom: 0 }}>
                    <a className="btn" target="_blank" rel="noreferrer"
                      href={memberWhatsappLink(info.phone, r.whatsappMessage)}>
                      Send on WhatsApp
                    </a>
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
