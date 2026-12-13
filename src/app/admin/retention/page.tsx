import RetentionResultView, { type RetentionMemberInfo } from "@/components/RetentionResultView";
import RetentionRunner from "@/components/RetentionRunner";
import { getLastRetentionRun, getRetentionSignals } from "@/lib/ai-features";
import { requireStaff } from "@/lib/auth";
import { prettyDate } from "@/lib/dates";
import { aiConfigured } from "@/lib/supabase";

export const dynamic = "force-dynamic";

/**
 * AI Retention (admin only): who may stop coming or not renew, why, and a
 * ready-to-send WhatsApp message for each. AI suggestion only — the owner
 * decides who to contact and what to say.
 */
export default async function RetentionPage() {
  await requireStaff("admin");
  const [signals, lastRun] = await Promise.all([
    getRetentionSignals(),
    getLastRetentionRun(),
  ]);
  const members: Record<string, RetentionMemberInfo> = {};
  for (const s of signals) {
    members[s.memberId] = {
      phone: s.phone,
      state: s.state,
      daysSinceLastCheckin: s.daysSinceLastCheckin,
      visitsLast30: s.visitsLast30,
      visitsPrev30: s.visitsPrev30,
      daysToExpiry: s.daysToExpiry,
    };
  }

  return (
    <div>
      <p className="eyebrow">Admin · AI Retention</p>
      <h1 style={{ fontSize: 32 }}>AI Retention</h1>
      <p className="muted" style={{ maxWidth: 760 }}>
        The AI reads each member&apos;s attendance trend, streak and days to
        expiry, flags who may drift away, and drafts a personal WhatsApp
        message for each. <strong>AI suggestion only — you decide</strong> who
        to contact. Member phone numbers and emails are never sent to the AI.
      </p>

      {!aiConfigured() && (
        <p className="notice">AI Retention is being set up — please check back soon. The last analysis (if any) is still shown below.</p>
      )}

      <p className="muted small">
        {signals.length} active/pending member(s) will be analysed.
      </p>
      <RetentionRunner members={members} />

      {lastRun && (
        <section style={{ marginTop: 30 }} aria-label="Last saved retention analysis">
          <h2>Last saved analysis</h2>
          <p className="muted small">
            {prettyDate(lastRun.created_at.slice(0, 10))} · model {lastRun.model} ·{" "}
            {lastRun.result.atRisk.length} member(s) flagged
          </p>
          <RetentionResultView result={lastRun.result} members={members} />
        </section>
      )}
    </div>
  );
}
