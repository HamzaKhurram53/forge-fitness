/** All business dates are plain YYYY-MM-DD strings in Asia/Karachi, never browser-local. */
export function todayKarachi(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Karachi", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(now);
}

const parse = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return { y, m, d };
};
const fmt = (y: number, m: number, d: number) =>
  `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

export function addDays(date: string, days: number): string {
  const { y, m, d } = parse(date);
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return fmt(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
}

/** Calendar months, clamped to month end: 2027-01-31 + 1 month = 2027-02-28. */
export function addMonths(date: string, months: number): string {
  const { y, m, d } = parse(date);
  const total = y * 12 + (m - 1) + months;
  const ny = Math.floor(total / 12), nm = (total % 12) + 1;
  const lastDay = new Date(Date.UTC(ny, nm, 0)).getUTCDate();
  return fmt(ny, nm, Math.min(d, lastDay));
}

export const maxDate = (a: string, b: string) => (a >= b ? a : b);
export const monthKey = (date: string) => date.slice(0, 7);
export const monthStart = (key: string) => `${key}-01`;
export const nextMonthStart = (key: string) => addMonths(`${key}-01`, 1);

export function prettyDate(date?: string | null): string {
  if (!date) return "—";
  const { y, m, d } = parse(date);
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })
    .format(new Date(Date.UTC(y, m - 1, d)));
}

export type MemberState = "pending" | "active" | "expiring" | "expired" | "cancelled";
export function memberState(
  m: { status: string; expiry_date: string | null }, today = todayKarachi(),
): MemberState {
  if (m.status === "pending") return "pending";
  if (m.status === "cancelled") return "cancelled";
  if (!m.expiry_date) return "active";
  if (m.expiry_date < today) return "expired";
  if (m.expiry_date <= addDays(today, 7)) return "expiring";
  return "active";
}
