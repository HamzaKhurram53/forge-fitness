import { getStaff } from "@/lib/auth";
import { todayKarachi } from "@/lib/dates";
import { toCsv } from "@/lib/data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** CSV backups. Members: any staff. Payments/expenses: admin only (RLS also blocks reception). */
export async function GET(_req: Request, { params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params;
  const staff = await getStaff();
  if (!staff) return new Response("Not signed in", { status: 401 });
  if (kind !== "members" && staff.profile.role !== "admin")
    return new Response("Admin only", { status: 403 });

  let csv: string;
  if (kind === "members") {
    const { data } = await staff.db.from("members").select("*").order("created_at");
    csv = toCsv(
      ["id", "full_name", "phone", "email", "plan_slug", "status", "start_date", "expiry_date", "admission_paid", "source", "notes", "created_at"],
      (data || []).map((m: Record<string, unknown>) => ["id", "full_name", "phone", "email", "plan_slug", "status", "start_date", "expiry_date", "admission_paid", "source", "notes", "created_at"].map((k) => m[k])),
    );
  } else if (kind === "payments") {
    const { data } = await staff.db.from("payments").select("*,members(full_name)").order("paid_at");
    csv = toCsv(["id", "member", "amount_pkr", "method", "plan_slug", "paid_at", "period_start", "period_end", "note"],
      (data || []).map((p: Record<string, unknown> & { members?: { full_name: string } }) =>
        [p.id, p.members?.full_name, p.amount_pkr, p.method, p.plan_slug, p.paid_at, p.period_start, p.period_end, p.note]));
  } else if (kind === "expenses") {
    const { data } = await staff.db.from("expenses").select("*").order("expense_date");
    csv = toCsv(["id", "category", "amount_pkr", "expense_date", "note"],
      (data || []).map((e: Record<string, unknown>) => [e.id, e.category, e.amount_pkr, e.expense_date, e.note]));
  } else return new Response("Unknown export", { status: 404 });

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="forge-fitness-${kind}-${todayKarachi()}.csv"`,
    },
  });
}
