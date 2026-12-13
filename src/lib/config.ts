export const GYM = {
  name: "FORGE FITNESS",
  tagline: "Strength & Conditioning",
  address: "DHA Phase 3, Lahore, Pakistan",
  phoneDisplay: "+92 309 9486187",
  phoneIntl: "923099486187",
  adminEmail: "forgefitness1226@gmail.com",
  timings: "10 AM – 11 PM",
  timezone: "Asia/Karachi",
} as const;

export type PlanSlug =
  | "admission" | "monthly" | "quarterly" | "half_yearly" | "yearly" | "personal_training";

export interface Plan {
  slug: PlanSlug; name: string; price_pkr: number;
  duration_months: number | null; kind: "membership" | "admission" | "addon";
  is_active?: boolean; sort_order?: number;
}

/** Fallback catalogue — the database `plans` table is the source of truth once Supabase is connected. */
export const FALLBACK_PLANS: Plan[] = [
  { slug: "admission", name: "Admission Fee", price_pkr: 3000, duration_months: null, kind: "admission", sort_order: 1 },
  { slug: "monthly", name: "Monthly", price_pkr: 7000, duration_months: 1, kind: "membership", sort_order: 2 },
  { slug: "quarterly", name: "3 Months", price_pkr: 20000, duration_months: 3, kind: "membership", sort_order: 3 },
  { slug: "half_yearly", name: "6 Months", price_pkr: 40000, duration_months: 6, kind: "membership", sort_order: 4 },
  { slug: "yearly", name: "Yearly", price_pkr: 84000, duration_months: 12, kind: "membership", sort_order: 5 },
  { slug: "personal_training", name: "Personal Training", price_pkr: 15000, duration_months: 1, kind: "addon", sort_order: 6 },
];

export const PAYMENT_METHODS = [
  { value: "cash", label: "Cash" }, { value: "bank", label: "Bank transfer" },
  { value: "easypaisa", label: "Easypaisa" }, { value: "jazzcash", label: "JazzCash" },
  { value: "card", label: "Card (manual)" },
] as const;

export const EXPENSE_CATEGORIES = [
  { value: "rent", label: "Rent" }, { value: "salaries", label: "Salaries" },
  { value: "electricity", label: "Electricity" }, { value: "other", label: "Other" },
] as const;

export const pkr = (n: number) => `PKR ${Math.round(n).toLocaleString("en-PK")}`;
export const whatsappLink = (text: string) =>
  `https://wa.me/${GYM.phoneIntl}?text=${encodeURIComponent(text)}`;

/** wa.me link to a member's own number (Pakistani numbers normalised to 92…). */
export function memberWhatsappLink(phone: string, message: string): string {
  let digits = (phone || "").replace(/\D/g, "");
  if (digits.startsWith("0")) digits = `92${digits.slice(1)}`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
