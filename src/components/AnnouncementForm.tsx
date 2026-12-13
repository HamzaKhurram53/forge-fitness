"use client";
import { useActionState } from "react";
import { createAnnouncement } from "@/app/admin/actions";
import SubmitButton from "@/components/SubmitButton";

export default function AnnouncementForm() {
  const [state, action] = useActionState(createAnnouncement, null);
  return (
    <form action={action} className="card" style={{ maxWidth: 680 }}>
      <h3>New announcement</h3>
      <p className="muted small">Published announcements appear in every member&apos;s portal. Keep it short — one notice at a time reads best.</p>
      <label htmlFor="title">Title</label>
      <input id="title" name="title" required maxLength={120} placeholder="e.g. Closed on Eid day" />
      <label htmlFor="body">Message</label>
      <textarea id="body" name="body" rows={3} required placeholder="e.g. The gym will be closed on Friday. Timings return to normal on Saturday." />
      {state && <p className={state.ok ? "success" : "error"}>{state.message}</p>}
      <SubmitButton pendingLabel="Publishing…" style={{ marginTop: 14 }}>Publish announcement</SubmitButton>
    </form>
  );
}
