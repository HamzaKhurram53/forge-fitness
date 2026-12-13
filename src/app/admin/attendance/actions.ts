"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { assertStaff } from "@/lib/auth";
import { markAttendance } from "@/lib/attendance";
import type { Member } from "@/lib/types";

const str = (f: FormData, k: string) => String(f.get(k) || "").trim();

/** Reception/admin manually marks a member present for today. */
export async function markPresent(f: FormData) {
  const { db } = await assertStaff();
  const memberId = str(f, "member_id");
  const q = str(f, "q");
  const back = (msg: string) =>
    redirect(`/admin/attendance?msg=${encodeURIComponent(msg)}${q ? `&q=${encodeURIComponent(q)}` : ""}`);

  const { data } = await db.from("members").select("*").eq("id", memberId).single();
  const member = data as Member | null;
  if (!member) back("Member not found.");

  const result = await markAttendance(member!, "manual", db);
  revalidatePath("/admin/attendance");
  revalidatePath("/portal");
  back(
    result.status === "marked" ? `${member!.full_name} marked present for today.`
    : result.status === "already" ? `${member!.full_name} is already checked in today.`
    : result.status === "setup" ? "Attendance is being set up — the attendance table does not exist yet (run migration 20261212000005)."
    : result.status === "blocked" ? `${member!.full_name} cannot check in: membership is ${result.state}.`
    : result.status === "error" ? `Could not mark attendance: ${result.message}`
    : "Could not mark attendance.",
  );
}
