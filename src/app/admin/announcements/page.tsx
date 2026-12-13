import { requireStaff } from "@/lib/auth";
import { prettyDate } from "@/lib/dates";
import type { Announcement } from "@/lib/types";
import { deleteAnnouncement, toggleAnnouncement } from "../actions";
import AnnouncementForm from "@/components/AnnouncementForm";
import ConfirmActionButton from "@/components/ConfirmActionButton";
import SubmitButton from "@/components/SubmitButton";

export default async function AnnouncementsPage() {
  const { db } = await requireStaff("admin");
  const { data } = await db.from("announcements").select("*").order("created_at", { ascending: false });
  const announcements = (data || []) as Announcement[];

  return (
    <>
      <h1 style={{ fontSize: 32 }}>Announcements</h1>
      <p className="muted">Active announcements show in every member&apos;s portal. Inactive ones are hidden from members but kept here.</p>

      <AnnouncementForm />

      <section className="card" style={{ marginTop: 18 }}>
        <h3>All announcements ({announcements.length})</h3>
        {announcements.length === 0 && <p className="muted">No announcements yet.</p>}
        {announcements.map((a) => (
          <div key={a.id} style={{ marginTop: 14, paddingTop: 14, borderTop: "1px solid var(--line)" }}>
            <p>
              <strong>{a.title}</strong>{" "}
              <span className={`pill ${a.is_active ? "active" : "cancelled"}`}>{a.is_active ? "active" : "hidden"}</span>
            </p>
            <p className="muted" style={{ whiteSpace: "pre-wrap" }}>{a.body}</p>
            <p className="muted small">{prettyDate(a.created_at.slice(0, 10))}</p>
            <div className="row">
              <form action={toggleAnnouncement.bind(null, a.id)}>
                <SubmitButton className="btn ghost" pendingLabel="Saving…">{a.is_active ? "Hide from portal" : "Show in portal"}</SubmitButton>
              </form>
              <ConfirmActionButton
                action={deleteAnnouncement.bind(null, a.id)}
                label="Delete"
                confirmLabel="Confirm delete?"
              />
            </div>
          </div>
        ))}
      </section>
    </>
  );
}
