export type Role = "admin" | "reception";
export interface Profile { id: string; email: string; full_name: string | null; role: Role }
export interface Member {
  id: string; full_name: string; phone: string; email: string | null;
  plan_slug: string | null; status: "pending" | "active" | "cancelled";
  start_date: string; expiry_date: string | null; admission_paid: boolean;
  notes: string | null; source: "public" | "staff"; created_at: string; updated_at?: string;
  roll_number: string; auth_user_id: string | null; must_change_password: boolean;
  /** Optional until migration 20261212000007 is applied. */
  personal_training?: boolean;
}
export interface Announcement {
  id: string; title: string; body: string; is_active: boolean; created_at: string;
}
export interface Payment {
  id: string; member_id: string; amount_pkr: number; method: string;
  plan_slug: string | null; paid_at: string; period_start: string | null;
  period_end: string | null; note: string | null; created_at: string;
  members?: { full_name: string } | null;
}
export interface Expense {
  id: string; category: string; amount_pkr: number; expense_date: string;
  note: string | null; created_at: string;
}
export interface Attendance {
  id: string; member_id: string; attendance_date: string;
  checked_in_at: string; source: "qr" | "manual";
}
