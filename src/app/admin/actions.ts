"use server";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { assertStaff } from "@/lib/auth";
import { addMonths, maxDate, todayKarachi } from "@/lib/dates";
import { getPlans, insertMember, updateMemberFields } from "@/lib/data";
import { setupPortalLoginForMember } from "@/lib/portal";
import { syncMemberToSheet, syncPaymentToSheet } from "@/lib/sheets";
import { supabaseService } from "@/lib/supabase";
import type { Member, Payment } from "@/lib/types";
import { formatRoll } from "@/lib/roll";

export type FormState = { ok: boolean; message: string } | null;

const str = (f: FormData, k: string) => String(f.get(k) || "").trim();
const int = (f: FormData, k: string) => Math.round(Number(f.get(k) || 0));
const refresh = () => { revalidatePath("/admin"); revalidatePath("/admin/members"); revalidatePath("/admin/reports"); revalidatePath("/admin/expenses"); };

export async function signOut() {
  const { db } = await assertStaff();
  await db.auth.signOut();
  redirect("/login");
}

export async function createMember(f: FormData) {
  const { db, profile } = await assertStaff();
  const planSlug = str(f, "plan_slug") || "monthly"; // members.plan_slug is NOT NULL
  const plan = (await getPlans(db)).find((p) => p.slug === planSlug);
  const start = str(f, "start_date") || todayKarachi();
  const paidNow = f.get("paid_now") === "on";
  const { data, error } = await insertMember(db, {
    full_name: str(f, "full_name"), phone: str(f, "phone").replace(/[\s-]/g, ""),
    email: str(f, "email").toLowerCase() || null, plan_slug: planSlug,
    status: paidNow ? "active" : "pending", start_date: start,
    expiry_date: plan?.duration_months ? addMonths(start, plan.duration_months) : null,
    admission_paid: f.get("admission_paid") === "on", notes: str(f, "notes") || null,
    personal_training: f.get("personal_training") === "on",
    source: "staff", created_by: profile.id,
  });
  if (error) throw new Error(error.message);
  const member = data as Member;
  if (paidNow && int(f, "amount_pkr") > 0) {
    const { data: pay } = await db.from("payments").insert({
      member_id: member.id, amount_pkr: int(f, "amount_pkr"), method: str(f, "method") || "cash",
      plan_slug: planSlug || null, paid_at: todayKarachi(), period_start: start,
      period_end: member.expiry_date, note: "Joining payment", recorded_by: profile.id,
    }).select("*").single();
    if (pay) after(async () => { await syncPaymentToSheet(pay as Payment, member.full_name); });
  }
  // Sheets sync and portal setup run after the response, so saving a member
  // never waits on them. Portal setup creates the login (temporary password
  // 12345678) and emails the member their roll number + password.
  after(async () => {
    await syncMemberToSheet(member);
    await setupPortalLoginForMember(member);
  });
  refresh();
  redirect(`/admin/members/${member.id}`);
}

export async function updateMember(id: string, f: FormData) {
  const { db } = await assertStaff();
  const { data, error } = await updateMemberFields(db, id, {
    full_name: str(f, "full_name"), phone: str(f, "phone").replace(/[\s-]/g, ""),
    email: str(f, "email").toLowerCase() || null, plan_slug: str(f, "plan_slug") || "monthly",
    status: str(f, "status"), start_date: str(f, "start_date"),
    expiry_date: str(f, "expiry_date") || null, admission_paid: f.get("admission_paid") === "on",
    personal_training: f.get("personal_training") === "on",
    notes: str(f, "notes") || null,
  });
  if (error) throw new Error(error.message);
  after(async () => { await syncMemberToSheet(data as Member); });
  refresh(); revalidatePath(`/admin/members/${id}`);
}

export async function deleteMember(id: string) {
  const { db } = await assertStaff("admin"); // deletes are admin-only, in RLS too
  // Remove the member's portal login too, so a deleted member cannot keep
  // signing in to the portal. The members row is deleted either way.
  const service = supabaseService();
  let portalUserId: string | null = null;
  if (service) {
    const { data } = await service.from("members").select("auth_user_id").eq("id", id).single();
    portalUserId = (data as { auth_user_id?: string | null } | null)?.auth_user_id ?? null;
  }
  const { error } = await db.from("members").delete().eq("id", id);
  if (error) throw new Error(error.message);
  if (service && portalUserId) {
    await service.auth.admin.deleteUser(portalUserId);
  }
  // No redirect() here: redirecting inside a server action left the delete
  // button silently doing nothing in the live test. The caller navigates
  // to /admin/members after this resolves, and surfaces any error.
  refresh();
}

/**
 * Set (or reset) a member's portal password. Admin only. The password is
 * never logged, printed, or returned — the caller only gets a success /
 * failure message. The member must change this temporary password on
 * their first portal login (must_change_password = true).
 *
 * If the member has no portal login yet, one is created in Supabase Auth:
 * with their real email if they have one, otherwise with a synthetic
 * email built from their roll number (ff-0001@members.forge.local), which
 * is never a real mailbox — the member logs in with roll number + password.
 */
export async function setPortalPassword(
  memberId: string, _prev: FormState, f: FormData,
): Promise<FormState> {
  await assertStaff("admin");
  const password = str(f, "password");
  if (password.length < 8) {
    return { ok: false, message: "Password must be at least 8 characters." };
  }
  const service = supabaseService();
  if (!service) {
    return { ok: false, message: "Service role is not configured — portal logins cannot be set up yet." };
  }
  const { data: m, error: memberError } = await service.from("members")
    .select("id, roll_number, email, auth_user_id").eq("id", memberId).single();
  if (memberError || !m) return { ok: false, message: "Member not found." };
  const member = m as { id: string; roll_number: string; email: string | null; auth_user_id: string | null };

  let authUserId = member.auth_user_id;
  if (authUserId) {
    const { error } = await service.auth.admin.updateUserById(authUserId, { password });
    if (error) return { ok: false, message: `Could not set the password: ${error.message}` };
  } else {
    const email = member.email?.toLowerCase()
      || `${member.roll_number.toLowerCase()}@members.forge.local`;
    const { data, error } = await service.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { roll_number: member.roll_number },
    });
    if (error || !data?.user) {
      return { ok: false, message: `Could not create the portal login: ${error?.message || "unknown error"}` };
    }
    authUserId = data.user.id;
  }

  const { error: linkError } = await service.from("members").update({
    auth_user_id: authUserId, must_change_password: true,
  }).eq("id", memberId);
  if (linkError) return { ok: false, message: `Password set, but the login could not be linked: ${linkError.message}` };

  revalidatePath(`/admin/members/${memberId}`);
  revalidatePath("/admin/members");
  return {
    ok: true,
    message: `Portal login is ready for roll ${formatRoll(member.roll_number)}. Give the member their roll number and this temporary password at the gym — they will be asked to change it on first login.`,
  };
}

/**
 * Email an existing member their portal login (roll number + temporary
 * password 12345678). Used for members who joined before auto-setup, or
 * when the welcome email needs resending. Creates the login first if the
 * member does not have one yet; if they do, their password is RESET to the
 * temporary one (and must be changed on next login) so the emailed
 * password actually works.
 */
export async function resendPortalWelcome(
  memberId: string, _prev: FormState, _f: FormData,
): Promise<FormState> {
  await assertStaff("admin");
  const service = supabaseService();
  if (!service) return { ok: false, message: "Service role is not configured." };
  const { data: m } = await service.from("members").select("*").eq("id", memberId).single();
  if (!m) return { ok: false, message: "Member not found." };
  if (!m.email) return { ok: false, message: "This member has no email address — add one in Edit member first." };
  const hadLogin = Boolean(m.auth_user_id);
  const result = await setupPortalLoginForMember(m as Member, { resetPassword: true });
  if (!result.ok) return { ok: false, message: `Portal login email not sent: ${result.error}` };
  if (result.emailStatus === "skipped")
    return { ok: false, message: "Portal login is ready with temporary password 12345678, but the email was NOT sent — email (Gmail SMTP) is not configured yet. Give the member the temporary password at the gym." };
  if (result.emailStatus === "failed")
    return { ok: false, message: "Portal login is ready with temporary password 12345678, but sending the email failed. Check Reports → integration logs, and give the member the temporary password at the gym." };
  revalidatePath(`/admin/members/${memberId}`);
  return { ok: true, message: `${hadLogin ? "Password reset and portal login email sent" : "Portal login email sent"} to ${m.email}. Roll ${formatRoll(m.roll_number)}, temporary password 12345678 — they must change it on first login.` };
}

/** Announcements (admin only). Shown in the member portal while active. */
export async function createAnnouncement(_prev: FormState, f: FormData): Promise<FormState> {
  await assertStaff("admin");
  const title = str(f, "title");
  const body = str(f, "body");
  if (!title || !body) return { ok: false, message: "Title and body are both required." };
  const { db } = await assertStaff("admin");
  const { error } = await db.from("announcements").insert({ title, body, is_active: true });
  if (error) return { ok: false, message: `Could not save the announcement: ${error.message}` };
  revalidatePath("/admin/announcements");
  revalidatePath("/portal");
  return { ok: true, message: "Announcement published — members will see it in their portal." };
}

export async function toggleAnnouncement(id: string) {
  const { db } = await assertStaff("admin");
  const { data } = await db.from("announcements").select("is_active").eq("id", id).single();
  if (!data) throw new Error("Announcement not found.");
  const { error } = await db.from("announcements").update({ is_active: !(data as { is_active: boolean }).is_active }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/admin/announcements");
  revalidatePath("/portal");
}

export async function deleteAnnouncement(id: string) {
  const { db } = await assertStaff("admin");
  const { error } = await db.from("announcements").delete().eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/admin/announcements");
  revalidatePath("/portal");
}

/**
 * Record a fee / renewal. This is the "auto-update" moment for cash, bank,
 * Easypaisa, JazzCash and reception card payments: the payment is saved, the
 * member is activated, and expiry extends from max(today, current expiry) —
 * renewing early never loses days, renewing late never back-dates.
 */
export async function recordPayment(memberId: string, f: FormData) {
  const { db, profile } = await assertStaff();
  const { data: m, error: me } = await db.from("members").select("*").eq("id", memberId).single();
  if (me || !m) throw new Error("Member not found.");
  const member = m as Member;
  const planSlug = str(f, "plan_slug") || member.plan_slug || "monthly";
  const plan = (await getPlans(db)).find((p) => p.slug === planSlug);
  const today = todayKarachi();
  const extendsMembership = f.get("extend") !== "off" && Boolean(plan?.duration_months) && plan?.kind === "membership";
  const from = member.status === "pending" ? maxDate(today, member.start_date)
    : maxDate(today, member.expiry_date || today);
  const newExpiry = extendsMembership ? addMonths(from, plan!.duration_months!) : member.expiry_date;
  const amount = int(f, "amount_pkr");
  if (amount <= 0) throw new Error("Enter the amount received.");

  // Double-submit guard: an identical payment recorded in the last 60
  // seconds is almost certainly a second click on a slow save, not a
  // second real payment. The live test triple-recorded PKR 10,000 this way.
  const paidAt = str(f, "paid_at") || today;
  const { data: recent } = await db.from("payments").select("id").eq("member_id", memberId)
    .eq("amount_pkr", amount).eq("method", str(f, "method") || "cash")
    .eq("plan_slug", planSlug).eq("paid_at", paidAt)
    .gte("created_at", new Date(Date.now() - 60_000).toISOString()).limit(1);
  if (recent && recent.length > 0) {
    refresh(); revalidatePath(`/admin/members/${memberId}`);
    return;
  }

  const { data: pay, error } = await db.from("payments").insert({
    member_id: memberId, amount_pkr: amount, method: str(f, "method") || "cash",
    plan_slug: planSlug, paid_at: str(f, "paid_at") || today,
    period_start: extendsMembership ? from : null, period_end: extendsMembership ? newExpiry : null,
    note: str(f, "note") || null, recorded_by: profile.id,
  }).select("*").single();
  if (error) throw new Error(error.message);

  const { data: updated } = await db.from("members").update({
    status: "active", plan_slug: plan?.kind === "membership" ? planSlug : member.plan_slug,
    expiry_date: newExpiry,
    admission_paid: member.admission_paid || f.get("admission_paid") === "on",
  }).eq("id", memberId).select("*").single();

  if (pay) after(async () => { await syncPaymentToSheet(pay as Payment, member.full_name); });
  if (updated) after(async () => { await syncMemberToSheet(updated as Member); });
  refresh(); revalidatePath(`/admin/members/${memberId}`);
}

export async function createExpense(f: FormData) {
  const { db, profile } = await assertStaff("admin");
  const { error } = await db.from("expenses").insert({
    category: str(f, "category"), amount_pkr: int(f, "amount_pkr"),
    expense_date: str(f, "expense_date") || todayKarachi(), note: str(f, "note") || null,
    created_by: profile.id,
  });
  if (error) throw new Error(error.message);
  refresh();
}

export async function deleteExpense(id: string) {
  const { db } = await assertStaff("admin");
  await db.from("expenses").delete().eq("id", id);
  refresh();
}

export async function updatePlanPrice(slug: string, f: FormData) {
  const { db } = await assertStaff("admin");
  const price = int(f, "price_pkr");
  if (price < 0) throw new Error("Price cannot be negative.");
  const { error } = await db.from("plans").update({ price_pkr: price }).eq("slug", slug);
  if (error) throw new Error(error.message);
  revalidatePath("/"); revalidatePath("/admin/settings");
}
