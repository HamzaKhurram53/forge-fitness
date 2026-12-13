"use client";
import { useState, useTransition } from "react";

/** Two-step button for a destructive server action: first click arms it,
 *  second click runs it. Shows any error instead of failing silently. */
export default function ConfirmActionButton({
  action, label, confirmLabel, className = "btn danger",
}: {
  action: () => Promise<void>;
  label: string;
  confirmLabel: string;
  className?: string;
}) {
  const [armed, setArmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [, startTransition] = useTransition();

  function onClick() {
    if (!armed) { setArmed(true); return; }
    setBusy(true);
    setError("");
    startTransition(async () => {
      try {
        await action();
      } catch (err) {
        setError(err instanceof Error ? err.message : "That did not work. Please try again.");
        setBusy(false);
        setArmed(false);
      }
    });
  }

  return (
    <span>
      <button type="button" className={className} onClick={onClick} disabled={busy} style={{ padding: "6px 10px", fontSize: 13 }}>
        {busy ? "Working…" : armed ? confirmLabel : label}
      </button>
      {error && <span className="error" style={{ display: "block", fontSize: 12 }}>{error}</span>}
    </span>
  );
}
