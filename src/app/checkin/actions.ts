"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { markAttendance, validCheckinToken } from "@/lib/attendance";
import { supabaseServer, supabaseService } from "@/lib/supabase";
import type { Member } from "@/lib/types";
import { formatRoll, rollLookupCandidates } from "@/lib/roll";

/**
 * QR check-in actions. The permanent token in the URL proves the member is at
 * the gym entrance today; identity comes from the portal session (existing
 * sign-in, or roll number + password entered here). Every failure is an
 * honest message — never a crash, including before the attendance table
 * exists.
 */

export type CheckinFormState = { ok: boolean; message: string } | null;

const str = (f: FormData, k: string) => String(f.get(k) || "").trim();
const genericError = "Wrong roll number or password. If you do not have a portal login yet, ask at reception.";

// Best-effort per-roll attempt limit (server actions do not receive the
// request IP; Supabase Auth protections are the second layer, as in the
// portal login).
const attempts = new Map<string, { count: number; reset: number }>();
function rateLimited(roll: string): boolean {
  const now = Date.now();
  const hit = attempts.get(roll);
  if (!hit || hit.reset < now) {
    attempts.set(roll, { count: 1, reset: now + 15 * 60 * 1000 });
    return false;
  }
  hit.count += 1;
  return hit.count > 10;
}

async function memberForUser(userId: string): Promise<Member | null> {
  const service = supabaseService();
  if (!service) return null;
  const { data } = await service.from("members").select("*").eq("auth_user_id", userId).single();
  return (data as Member) || null;
}

function finish(token: string, status: string): never {
  revalidatePath("/portal");
  revalidatePath("/admin/attendance");
  redirect(`/checkin?t=${encodeURIComponent(token)}&result=${status}`);
}

/** One-tap check-in for a member already signed in on this phone. */
export async function checkInSignedIn(token: string) {
  if (!validCheckinToken(token)) finish(token, "expired-code");
  const db = await supabaseServer();
  const { data: { user } } = db ? await db.auth.getUser() : { data: { user: null } };
  if (!user) finish(token, "signin");
  const member = await memberForUser(user.id);
  if (!member) finish(token, "signin");
  const result = await markAttendance(member!, "qr");
  finish(token, result.status === "blocked" ? `blocked-${result.state}` : result.status);
}

/** Sign in with roll number + password, then check in. */
export async function signInAndCheckIn(
  token: string, _prev: CheckinFormState, f: FormData,
): Promise<CheckinFormState> {
  if (!validCheckinToken(token)) {
    return { ok: false, message: "This code is not valid — scan the QR code at the gym entrance." };
  }
  const roll = formatRoll(str(f, "roll_number"));
  const password = str(f, "password");
  if (!roll || !password) return { ok: false, message: genericError };
  if (rateLimited(roll)) {
    return { ok: false, message: "Too many attempts. Please wait a few minutes or ask at reception." };
  }

  const service = supabaseService();
  const db = await supabaseServer();
  if (!service || !db) return { ok: false, message: genericError };

  const { data: memberRow } = await service.from("members")
    .select("*").in("roll_number", rollLookupCandidates(roll)).limit(1).maybeSingle();
  const member = memberRow as Member | null;
  if (!member?.auth_user_id) return { ok: false, message: genericError };

  const { data: authUser, error: userError } = await service.auth.admin.getUserById(member.auth_user_id);
  const email = authUser?.user?.email;
  if (userError || !email) return { ok: false, message: genericError };

  const { error } = await db.auth.signInWithPassword({ email, password });
  if (error) return { ok: false, message: genericError };

  const result = await markAttendance(member, "qr");
  finish(token, result.status === "blocked" ? `blocked-${result.state}` : result.status);
}
