import {
  buildLeaderboard, computeStats,
  type AttendanceRow, type LeaderboardData, type MemberStats,
} from "./badges";
import { monthKey, todayKarachi } from "./dates";
import { supabaseService } from "./supabase";
import type { Member } from "./types";

export type { BoardEntry, LatestBadge, LeaderboardData } from "./badges";

/**
 * Public leaderboard data. SERVER ONLY (service role) — but the payload
 * is deliberately public-safe: first name + last initial and counts.
 * Never roll numbers, phone, email or payment data. Degrades to
 * `available: false` if the attendance table or service key is missing,
 * so the homepage never breaks.
 */

function emptyBoard(): LeaderboardData {
  const [y, m] = monthKey(todayKarachi()).split("-").map(Number);
  return {
    available: false,
    monthLabel: new Intl.DateTimeFormat("en-GB", {
      month: "long", year: "numeric", timeZone: "UTC",
    }).format(new Date(Date.UTC(y, m - 1, 1))),
    memberOfMonth: null, monthBoard: [], streakBoard: [],
    allTimeBoard: [], latestBadges: [], rankedThisMonth: 0,
  };
}

interface MemberRow {
  id: string;
  full_name: string;
  status: string;
  start_date: string;
  personal_training?: boolean;
}

export async function getLeaderboard(): Promise<LeaderboardData> {
  const service = supabaseService();
  if (!service) return emptyBoard();
  try {
    const [membersRes, { data: rows, error: aErr }] = await Promise.all([
      service.from("members")
        .select("id, full_name, status, start_date, personal_training")
        .neq("status", "cancelled").limit(2000),
      service.from("attendance")
        .select("member_id, attendance_date, checked_in_at")
        .order("attendance_date", { ascending: true })
        .limit(20000),
    ]);
    let members = membersRes.data as MemberRow[] | null;
    let mErr = membersRes.error;
    if (mErr && (mErr.message || "").includes("personal_training")) {
      // Column not migrated yet — board still works, PT Pro just stays locked.
      const retry = await service.from("members")
        .select("id, full_name, status, start_date")
        .neq("status", "cancelled").limit(2000);
      members = retry.data as MemberRow[] | null;
      mErr = retry.error;
    }
    if (mErr || aErr || !members) return emptyBoard();

    const rowsByMember = new Map<string, AttendanceRow[]>();
    for (const r of rows || []) {
      const list = rowsByMember.get(r.member_id as string);
      const row: AttendanceRow = {
        date: r.attendance_date as string,
        checkedInAt: (r.checked_in_at as string) ?? null,
      };
      if (list) list.push(row); else rowsByMember.set(r.member_id as string, [row]);
    }

    return buildLeaderboard(
      members.map((member) => ({
        id: member.id,
        fullName: member.full_name,
        startDate: member.start_date,
        personalTraining: member.personal_training,
      })),
      rowsByMember,
    );
  } catch {
    return emptyBoard();
  }
}

/**
 * One member's badge stats for the portal (includes check-in times for
 * Morning Grinder / Night Owl). Never throws; empty rows on any failure.
 */
export async function getMemberStats(
  member: Pick<Member, "id" | "start_date" | "personal_training">,
): Promise<MemberStats> {
  let rows: AttendanceRow[] = [];
  const service = supabaseService();
  if (service) {
    try {
      const { data, error } = await service.from("attendance")
        .select("attendance_date, checked_in_at")
        .eq("member_id", member.id)
        .order("attendance_date", { ascending: true })
        .limit(2000);
      if (!error && data) {
        rows = data.map((r) => ({
          date: r.attendance_date as string,
          checkedInAt: (r.checked_in_at as string) ?? null,
        }));
      }
    } catch { /* badges simply show as locked */ }
  }
  return computeStats({
    rows,
    startDate: member.start_date,
    personalTraining: member.personal_training,
  });
}
