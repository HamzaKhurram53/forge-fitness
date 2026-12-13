import { createHmac, timingSafeEqual } from "crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays, memberState, todayKarachi, type MemberState } from "./dates";
import { env, supabaseService } from "./supabase";
import type { Member } from "./types";

/**
 * Attendance: entrance-QR check-in + manual marking.
 *
 * The QR code printed at the entrance encodes /checkin?t=<token>, where the
 * token is a permanent HMAC keyed with CRON_SECRET (server only — the secret
 * itself never reaches a browser, only the token). The poster is printed
 * once and works for life; note that rotating CRON_SECRET changes the token,
 * so the poster must be reprinted after any rotation. Date-based tokens from
 * the earlier daily-rotating scheme (today/yesterday) are still accepted so
 * an already-printed daily poster keeps working.
 *
 * Everything here degrades gracefully while the attendance table does not
 * exist yet (migration 20261212000005 not run): reads report
 * `available: false` and marking reports `setup`, never a crash.
 */

function hmacToken(label: string): string | null {
  if (!env.cronSecret) return null;
  return createHmac("sha256", env.cronSecret)
    .update(`forge-checkin:${label}`)
    .digest("hex")
    .slice(0, 32);
}

/** Permanent entrance token — the printed poster never expires. */
export function permanentCheckinToken(): string | null {
  return hmacToken("permanent");
}

/** Legacy daily token, still accepted for already-printed daily posters. */
export function checkinToken(date: string): string | null {
  return hmacToken(date);
}

export function checkinUrl(): string | null {
  const token = permanentCheckinToken();
  if (!token) return null;
  return `${env.siteUrl.replace(/\/$/, "")}/checkin?t=${token}`;
}

/**
 * Permanent token, or a legacy daily token for today/yesterday.
 * Returns "permanent" or the matched date.
 */
export function validCheckinToken(token: string | null | undefined): string | null {
  if (!token) return null;
  const today = todayKarachi();
  const candidates: [string, string | null][] = [
    ["permanent", permanentCheckinToken()],
    [today, checkinToken(today)],
    [addDays(today, -1), checkinToken(addDays(today, -1))],
  ];
  for (const [label, expected] of candidates) {
    if (!expected || expected.length !== token.length) continue;
    if (timingSafeEqual(Buffer.from(expected), Buffer.from(token))) return label;
  }
  return null;
}

interface PgError { code?: string; message?: string }

/** True when the attendance table simply is not there yet. */
export function attendanceTableMissing(error: PgError | null | undefined): boolean {
  if (!error) return false;
  const msg = (error.message || "").toLowerCase();
  return error.code === "42P01" || error.code === "PGRST205"
    || msg.includes("attendance") && (msg.includes("does not exist") || msg.includes("schema cache") || msg.includes("could not find"));
}

export interface MemberAttendance {
  available: boolean;
  /** YYYY-MM-DD dates attended, newest first. */
  dates: string[];
}

/** A member's attendance dates (last ~13 months). Never throws. */
export async function getMemberAttendance(memberId: string): Promise<MemberAttendance> {
  const service = supabaseService();
  if (!service) return { available: false, dates: [] };
  try {
    const { data, error } = await service.from("attendance")
      .select("attendance_date")
      .eq("member_id", memberId)
      .gte("attendance_date", addDays(todayKarachi(), -400))
      .order("attendance_date", { ascending: false })
      .limit(400);
    if (error) return { available: false, dates: [] };
    return { available: true, dates: (data || []).map((r) => r.attendance_date as string) };
  } catch {
    return { available: false, dates: [] };
  }
}

export type MarkResult =
  | { status: "marked" | "already" | "setup"; state: MemberState }
  | { status: "blocked"; state: MemberState }
  | { status: "error"; state: MemberState; message: string };

/**
 * Mark a member present today. Only active/expiring memberships can check
 * in. Idempotent: a second scan the same day reports "already".
 */
export async function markAttendance(
  member: Pick<Member, "id" | "status" | "expiry_date">,
  source: "qr" | "manual",
  db?: SupabaseClient,
): Promise<MarkResult> {
  const today = todayKarachi();
  const state = memberState(member, today);
  if (state !== "active" && state !== "expiring") return { status: "blocked", state };

  const client = db || supabaseService();
  if (!client) return { status: "setup", state };
  try {
    const { error } = await client.from("attendance").insert({
      member_id: member.id, attendance_date: today, source,
    });
    if (!error) return { status: "marked", state };
    if (error.code === "23505") return { status: "already", state }; // unique(member, date)
    if (attendanceTableMissing(error)) return { status: "setup", state };
    return { status: "error", state, message: error.message };
  } catch {
    return { status: "setup", state };
  }
}

/** Consecutive attended days ending today (or yesterday, before today's visit). */
export function attendanceStreak(dates: string[], today = todayKarachi()): number {
  const set = new Set(dates);
  let cursor = set.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (set.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export const visitsInMonth = (dates: string[], month: string) =>
  dates.filter((d) => d.startsWith(month)).length;
