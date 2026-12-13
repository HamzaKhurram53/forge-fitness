import { addDays, addMonths, monthKey, todayKarachi } from "./dates";

/**
 * Member badges + leaderboard maths. Pure and client-safe (no DB, no
 * secrets): the same code powers the public leaderboard API, the homepage
 * section and the member portal "My badges" card. Everything is computed
 * on the fly from attendance rows + membership dates — no badge tables.
 *
 * Privacy: the public board only ever shows `publicName()` (first name +
 * last initial) and aggregate counts. Roll numbers, phone, email and
 * payment data never leave the server.
 */

export interface AttendanceRow {
  /** YYYY-MM-DD (Asia/Karachi). */
  date: string;
  /** ISO timestamp of the check-in, when known (for time-of-day badges). */
  checkedInAt?: string | null;
}

export interface BadgeInput {
  /** Attendance rows, any order; duplicate dates are ignored. */
  rows: AttendanceRow[];
  /** Membership start date YYYY-MM-DD. */
  startDate: string;
  personalTraining?: boolean;
  /** Override "today" (YYYY-MM-DD) for tests. */
  today?: string;
}

export interface BadgeDef {
  id: string;
  name: string;
  /** How to earn it, shown in the catalogue and portal. */
  criteria: string;
  /** Short flavour line. */
  blurb: string;
}

export const BADGES: BadgeDef[] = [
  { id: "first-step", name: "First Step", criteria: "Check in for the first time", blurb: "Every forge journey starts with one scan." },
  { id: "on-fire", name: "On Fire", criteria: "Train 3 days in a row", blurb: "Three straight days — the fire is lit." },
  { id: "week-warrior", name: "Week Warrior", criteria: "Train 7 days in a row", blurb: "A full week without missing a day." },
  { id: "iron-will", name: "Iron Will", criteria: "Train 14 days in a row", blurb: "Two weeks of unbroken discipline." },
  { id: "unstoppable", name: "Unstoppable", criteria: "Train 30 days in a row", blurb: "A month straight. Nothing stops you." },
  { id: "regular", name: "Regular", criteria: "10 visits in one calendar month", blurb: "The gym is part of your routine now." },
  { id: "machine", name: "Machine", criteria: "20 visits in one calendar month", blurb: "Nearly every day, all month long." },
  { id: "century-club", name: "Century Club", criteria: "100 total visits", blurb: "One hundred sessions forged." },
  { id: "morning-grinder", name: "Morning Grinder", criteria: "10 check-ins before 1 PM", blurb: "You train while the city wakes up." },
  { id: "night-owl", name: "Night Owl", criteria: "10 check-ins after 8 PM", blurb: "Last sets under the lights." },
  { id: "loyal", name: "Loyal", criteria: "6 months of membership", blurb: "Half a year with the Forge family." },
  { id: "forge-veteran", name: "Forge Veteran", criteria: "1 year of membership", blurb: "A full year forged in iron." },
  { id: "pt-pro", name: "PT Pro", criteria: "Train with a personal trainer", blurb: "Coached, programmed, accountable." },
];

export interface BadgeStatus {
  id: string;
  earned: boolean;
  /** YYYY-MM-DD the badge was (first) earned, when derivable. */
  earnedDate: string | null;
  /** Progress toward the badge, e.g. 4 of 7. */
  progress: number;
  target: number;
  /** Human hint, e.g. "4/7 day streak". */
  progressLabel: string;
}

export interface MemberStats {
  totalVisits: number;
  monthVisits: number;
  currentStreak: number;
  bestStreak: number;
  badgesEarned: number;
  badges: BadgeStatus[];
}

/** "zoha adnan" -> "Zoha A." · "Ashar" -> "Ashar". Public-board safe. */
export function publicName(fullName: string): string {
  const parts = (fullName || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "Member";
  const first = parts[0].charAt(0).toUpperCase() + parts[0].slice(1);
  if (parts.length === 1) return first;
  return `${first} ${parts[parts.length - 1].charAt(0).toUpperCase()}.`;
}

/** Sorted unique attendance dates, ascending. */
export function uniqueDates(rows: AttendanceRow[]): string[] {
  return [...new Set(rows.map((r) => r.date))].sort();
}

/** Consecutive attended days ending today (or yesterday, before today's visit). */
export function currentStreak(dates: string[], today = todayKarachi()): number {
  const set = new Set(dates);
  let cursor = set.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (set.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

/** Longest run of consecutive days, and the date each run-length was first hit. */
function streakRuns(dates: string[]): { best: number; reachedOn: Map<number, string> } {
  const reachedOn = new Map<number, string>();
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const date of dates) {
    run = prev !== null && addDays(prev, 1) === date ? run + 1 : 1;
    if (run > best) best = run;
    if (!reachedOn.has(run)) reachedOn.set(run, date);
    prev = date;
  }
  return { best, reachedOn };
}

/** Hour of day (0-23) in Asia/Karachi for an ISO timestamp, or null. */
export function karachiHour(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return null;
  const h = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Karachi", hour: "2-digit", hourCycle: "h23",
  }).format(new Date(t));
  const n = Number(h);
  return Number.isNaN(n) ? null : n % 24;
}

/** Whole calendar months from start to today (0 if start is in the future). */
function monthsBetween(start: string, today: string): number {
  if (today < start) return 0;
  let months = 0;
  while (addMonths(start, months + 1) <= today) months += 1;
  return months;
}

export function computeStats(input: BadgeInput): MemberStats {
  const today = input.today || todayKarachi();
  const dates = uniqueDates(input.rows);
  const totalVisits = dates.length;
  const month = monthKey(today);
  const monthVisits = dates.filter((d) => d.startsWith(month)).length;
  const streakNow = currentStreak(dates, today);
  const { best: bestStreak, reachedOn } = streakRuns(dates);

  // Best calendar month + the date its 10th / 20th visit landed.
  const byMonth = new Map<string, string[]>();
  for (const d of dates) {
    const key = monthKey(d);
    const list = byMonth.get(key);
    if (list) list.push(d); else byMonth.set(key, [d]);
  }
  let bestMonthCount = 0;
  let regularDate: string | null = null;
  let machineDate: string | null = null;
  for (const list of byMonth.values()) {
    if (list.length > bestMonthCount) bestMonthCount = list.length;
    if (list.length >= 10 && (regularDate === null || list[9] < regularDate)) regularDate = list[9];
    if (list.length >= 20 && (machineDate === null || list[19] < machineDate)) machineDate = list[19];
  }

  // Time-of-day check-ins (one per day, earliest qualifying row wins the date).
  const morningDates: string[] = [];
  const nightDates: string[] = [];
  const seenMorning = new Set<string>();
  const seenNight = new Set<string>();
  const sortedRows = [...input.rows].sort((a, b) => a.date.localeCompare(b.date));
  for (const row of sortedRows) {
    const hour = karachiHour(row.checkedInAt);
    if (hour === null) continue;
    if (hour < 13 && !seenMorning.has(row.date)) { seenMorning.add(row.date); morningDates.push(row.date); }
    if (hour >= 20 && !seenNight.has(row.date)) { seenNight.add(row.date); nightDates.push(row.date); }
  }

  const months = monthsBetween(input.startDate, today);
  const streakBadge = (id: string, target: number): BadgeStatus => ({
    id,
    earned: bestStreak >= target,
    earnedDate: bestStreak >= target ? (reachedOn.get(target) ?? null) : null,
    progress: Math.min(bestStreak, target),
    target,
    progressLabel: `${Math.min(bestStreak, target)}/${target} day streak`,
  });

  const badges: BadgeStatus[] = [
    {
      id: "first-step", earned: totalVisits >= 1,
      earnedDate: totalVisits >= 1 ? dates[0] : null,
      progress: Math.min(totalVisits, 1), target: 1,
      progressLabel: totalVisits >= 1 ? "First visit done" : "Scan the entrance QR",
    },
    streakBadge("on-fire", 3),
    streakBadge("week-warrior", 7),
    streakBadge("iron-will", 14),
    streakBadge("unstoppable", 30),
    {
      id: "regular", earned: bestMonthCount >= 10, earnedDate: regularDate,
      progress: Math.min(bestMonthCount, 10), target: 10,
      progressLabel: `${Math.min(bestMonthCount, 10)}/10 visits in a month`,
    },
    {
      id: "machine", earned: bestMonthCount >= 20, earnedDate: machineDate,
      progress: Math.min(bestMonthCount, 20), target: 20,
      progressLabel: `${Math.min(bestMonthCount, 20)}/20 visits in a month`,
    },
    {
      id: "century-club", earned: totalVisits >= 100,
      earnedDate: totalVisits >= 100 ? dates[99] : null,
      progress: Math.min(totalVisits, 100), target: 100,
      progressLabel: `${Math.min(totalVisits, 100)}/100 total visits`,
    },
    {
      id: "morning-grinder", earned: morningDates.length >= 10,
      earnedDate: morningDates.length >= 10 ? morningDates[9] : null,
      progress: Math.min(morningDates.length, 10), target: 10,
      progressLabel: `${Math.min(morningDates.length, 10)}/10 early check-ins`,
    },
    {
      id: "night-owl", earned: nightDates.length >= 10,
      earnedDate: nightDates.length >= 10 ? nightDates[9] : null,
      progress: Math.min(nightDates.length, 10), target: 10,
      progressLabel: `${Math.min(nightDates.length, 10)}/10 late check-ins`,
    },
    {
      id: "loyal", earned: months >= 6,
      earnedDate: months >= 6 ? addMonths(input.startDate, 6) : null,
      progress: Math.min(months, 6), target: 6,
      progressLabel: `${Math.min(months, 6)}/6 months a member`,
    },
    {
      id: "forge-veteran", earned: months >= 12,
      earnedDate: months >= 12 ? addMonths(input.startDate, 12) : null,
      progress: Math.min(months, 12), target: 12,
      progressLabel: `${Math.min(months, 12)}/12 months a member`,
    },
    {
      id: "pt-pro", earned: Boolean(input.personalTraining),
      earnedDate: input.personalTraining ? input.startDate : null,
      progress: input.personalTraining ? 1 : 0, target: 1,
      progressLabel: input.personalTraining ? "Personal training member" : "Add personal training",
    },
  ];

  return {
    totalVisits,
    monthVisits,
    currentStreak: streakNow,
    bestStreak,
    badgesEarned: badges.filter((b) => b.earned).length,
    badges,
  };
}

/** Public board row: name is first name + last initial, counts only. */
export interface BoardEntry {
  name: string;
  monthVisits: number;
  streak: number;
  totalVisits: number;
  badges: number;
}

export interface LatestBadge {
  name: string;
  badgeId: string;
  /** YYYY-MM-DD earned. */
  date: string;
}

export interface LeaderboardData {
  available: boolean;
  /** e.g. "December 2026" */
  monthLabel: string;
  memberOfMonth: BoardEntry | null;
  monthBoard: BoardEntry[];
  streakBoard: BoardEntry[];
  allTimeBoard: BoardEntry[];
  latestBadges: LatestBadge[];
  /** Members with at least one visit this month. */
  rankedThisMonth: number;
}

export interface LeaderboardMember {
  id: string;
  fullName: string;
  startDate: string;
  personalTraining?: boolean;
}

/**
 * Aggregate members + their attendance rows into the public boards.
 * Pure: the server fetches rows, this decides ranks. Member of the month
 * is most visits this month, ties broken by longest current streak.
 */
export function buildLeaderboard(
  members: LeaderboardMember[],
  rowsByMember: Map<string, AttendanceRow[]>,
  today = todayKarachi(),
): LeaderboardData {
  const [y, m] = monthKey(today).split("-").map(Number);
  const monthLabel = new Intl.DateTimeFormat("en-GB", {
    month: "long", year: "numeric", timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, 1)));

  const entries: BoardEntry[] = [];
  const latest: LatestBadge[] = [];
  const latestCutoff = addDays(today, -60);

  for (const member of members) {
    const stats = computeStats({
      rows: rowsByMember.get(member.id) || [],
      startDate: member.startDate,
      personalTraining: member.personalTraining,
      today,
    });
    const name = publicName(member.fullName);
    entries.push({
      name,
      monthVisits: stats.monthVisits,
      streak: stats.currentStreak,
      totalVisits: stats.totalVisits,
      badges: stats.badgesEarned,
    });
    for (const b of stats.badges) {
      if (b.earned && b.earnedDate && b.earnedDate >= latestCutoff) {
        latest.push({ name, badgeId: b.id, date: b.earnedDate });
      }
    }
  }

  const byName = (a: BoardEntry, b: BoardEntry) => a.name.localeCompare(b.name);
  const monthBoard = entries
    .filter((e) => e.monthVisits > 0)
    .sort((a, b) => b.monthVisits - a.monthVisits || b.streak - a.streak
      || b.totalVisits - a.totalVisits || byName(a, b))
    .slice(0, 10);
  const streakBoard = entries
    .filter((e) => e.streak >= 2)
    .sort((a, b) => b.streak - a.streak || b.monthVisits - a.monthVisits || byName(a, b))
    .slice(0, 10);
  const allTimeBoard = entries
    .filter((e) => e.totalVisits > 0)
    .sort((a, b) => b.totalVisits - a.totalVisits || b.badges - a.badges || byName(a, b))
    .slice(0, 10);
  latest.sort((a, b) => b.date.localeCompare(a.date) || a.name.localeCompare(b.name));

  return {
    available: true,
    monthLabel,
    memberOfMonth: monthBoard[0] ?? null,
    monthBoard,
    streakBoard,
    allTimeBoard,
    latestBadges: latest.slice(0, 6),
    rankedThisMonth: entries.filter((e) => e.monthVisits > 0).length,
  };
}
