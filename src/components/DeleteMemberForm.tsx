"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { deleteMember } from "@/app/admin/actions";

/** Two-step delete: first click arms it, second click deletes. Shows a real
 *  error if the delete fails, instead of silently staying on the page. */
export default function DeleteMemberForm({ memberId, compact = false }: { memberId: string; compact?: boolean }) {
  const router = useRouter();
  const [armed, setArmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function onClick() {
    if (!armed) {
      setArmed(true);
      return;
    }
    setBusy(true);
    setError("");
    try {
      await deleteMember(memberId);
      router.push("/admin/members");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed. Please try again.");
      setBusy(false);
      setArmed(false);
    }
  }

  if (compact) {
    return (
      <span>
        <button type="button" className="btn danger" onClick={onClick} disabled={busy} style={{ padding: "6px 10px", fontSize: 13 }}>
          {busy ? "Deleting…" : armed ? "Confirm delete?" : "Delete"}
        </button>
        {error && <span className="error" style={{ display: "block", fontSize: 12 }}>{error}</span>}
      </span>
    );
  }
  return (
    <div style={{ marginTop: 18 }}>
      <button type="button" className="btn danger" onClick={onClick} disabled={busy}>
        {busy ? "Deleting…" : armed ? "Click again to confirm delete" : "Delete member and payment history"}
      </button>
      <span className="muted small"> Admin only. Prefer setting status to cancelled.</span>
      {error && <p className="error">{error}</p>}
    </div>
  );
}
