"use client";
import { useActionState } from "react";
import RetentionResultView, { type RetentionMemberInfo } from "@/components/RetentionResultView";
import SubmitButton from "@/components/SubmitButton";
import { runRetentionAnalysis, type RetentionState } from "@/app/admin/retention/actions";

/** Run button + freshly generated retention analysis. */
export default function RetentionRunner({ members }: { members: Record<string, RetentionMemberInfo> }) {
  const [state, action] = useActionState<RetentionState, FormData>(runRetentionAnalysis, null);
  return (
    <div>
      <form action={action}>
        <SubmitButton pendingLabel="Analysing members…">Run AI analysis</SubmitButton>
        <span className="muted small" style={{ marginLeft: 12 }}>
          Up to 10 runs per day. Takes a few seconds.
        </span>
      </form>
      {state && (
        <p className={state.ok ? "success" : "error"} style={{ marginTop: 16 }} role="status">
          {state.message}
        </p>
      )}
      {state?.ok && state.result && (
        <section style={{ marginTop: 18 }} aria-label="New retention analysis">
          <h2>New analysis</h2>
          <RetentionResultView result={state.result} members={members} />
        </section>
      )}
    </div>
  );
}
