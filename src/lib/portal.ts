import { redirect } from "next/navigation";
import { getMemberAttendance, type MemberAttendance } from "./attendance";
import { getPlans, personalTrainingPrice } from "./data";
import { emailShell, sendEmail } from "./email";
import { env, logIntegration, supabaseServer, supabaseService } from "./supabase";
import { pkr, type Plan } from "./config";
import type { Announcement, Member, Payment } from "./types";
import { formatRoll } from "./roll";

/**
 * Temporary portal password every new member starts with. Hamza chose this
 * value; it is the same for every new member, so it MUST be changed on
 * first login (must_change_password = true forces that). Admin can reset it
 * any time from the member's page.
 */
export const DEFAULT_TEMP_PASSWORD = "12345678";

/**
 * Auto portal setup for a new member: create their Supabase Auth login with
 * the default temporary password (if they do not have one yet) and email
 * them their roll number + password + portal link. Runs in the background
 * after a join/add, so it never blocks the response. Failures are logged to
 * integration_logs and never break the join itself — the member can always
 * be set up manually from the admin member page.
 *
 * With options.resetPassword (admin resend only), a member who already has
 * a login has their password reset back to the temporary one and
 * must_change_password set again BEFORE the email goes out — otherwise the
 * emailed temporary password would not work for a member who had already
 * changed it. If the reset fails, no email is sent and the error is
 * returned so the admin UI can report it honestly.
 */
export async function setupPortalLoginForMember(
  member: Member,
  options?: { resetPassword?: boolean },
): Promise<{ ok: boolean; error?: string; emailStatus?: "sent" | "failed" | "skipped" | "no_email" }> {
  const service = supabaseService();
  if (!service) return { ok: false, error: "Service role not configured" };
  // select("*") so this works before and after the personal_training
  // column exists; the flag falls back to the row the caller just inserted.
  const { data: m } = await service.from("members")
    .select("*").eq("id", member.id).single();
  if (!m) return { ok: false, error: "Member not found" };
  const personalTraining = Boolean(m.personal_training ?? member.personal_training);

  let authUserId = m.auth_user_id as string | null;
  if (!authUserId) {
    const email = (m.email as string | null)?.toLowerCase()
      || `${(m.roll_number as string).toLowerCase()}@members.forge.local`;
    const { data, error } = await service.auth.admin.createUser({
      email,
      password: DEFAULT_TEMP_PASSWORD,
      email_confirm: true,
      user_metadata: { roll_number: m.roll_number },
    });
    if (error || !data?.user) {
      const msg = error?.message || "Could not create portal login";
      await logIntegration("portal", "auto_setup", "failed", { entityType: "member", entityId: member.id, error: msg });
      return { ok: false, error: msg };
    }
    authUserId = data.user.id;
    const { error: linkError } = await service.from("members").update({
      auth_user_id: authUserId, must_change_password: true,
    }).eq("id", member.id);
    if (linkError) {
      await logIntegration("portal", "auto_setup", "failed", { entityType: "member", entityId: member.id, error: linkError.message });
      return { ok: false, error: linkError.message };
    }
  } else if (options?.resetPassword) {
    // Admin resend for a member who already has a login: reset the password
    // to the temporary one first, so the emailed password actually works.
    const { error: resetError } = await service.auth.admin.updateUserById(authUserId, {
      password: DEFAULT_TEMP_PASSWORD,
    });
    if (resetError) {
      await logIntegration("portal", "password_reset", "failed", { entityType: "member", entityId: member.id, error: resetError.message });
      return { ok: false, error: `Password reset failed: ${resetError.message}` };
    }
    const { error: flagError } = await service.from("members").update({
      must_change_password: true,
    }).eq("id", member.id);
    if (flagError) {
      await logIntegration("portal", "password_reset", "failed", { entityType: "member", entityId: member.id, error: flagError.message });
      return { ok: false, error: `Password was reset, but the forced password change could not be set: ${flagError.message}` };
    }
  }

  if (!m.email) return { ok: true, emailStatus: "no_email" };
  {
    const portalUrl = `${env.siteUrl}/portal/login`;
    // Personal training: mention it is included, and for a pending member
    // show the total due at joining with PT in the breakdown.
    let ptHtml = "", ptText = "";
    if (personalTraining) {
      const plans = await getPlans(service);
      const plan = plans.find((p) => p.slug === m.plan_slug);
      const admissionPrice = plans.find((p) => p.slug === "admission")?.price_pkr ?? 3000;
      const ptPrice = personalTrainingPrice(plans);
      if (m.status === "pending" && plan) {
        const admissionDue = m.admission_paid ? 0 : admissionPrice;
        const totalDue = plan.price_pkr + admissionDue + ptPrice;
        const breakdown = `${pkr(plan.price_pkr)} ${plan.name}${admissionDue ? ` + ${pkr(admissionDue)} admission` : ""} + ${pkr(ptPrice)} personal training`;
        ptHtml = `<p>Personal training is included in your membership. Total due at joining: <strong>${pkr(totalDue)}</strong> (${breakdown}).</p>`;
        ptText = `\n\nPersonal training is included in your membership. Total due at joining: ${pkr(totalDue)} (${breakdown}).`;
      } else {
        ptHtml = `<p>Personal training is included in your membership (+${pkr(ptPrice)}).</p>`;
        ptText = `\n\nPersonal training is included in your membership (+${pkr(ptPrice)}).`;
      }
    }
    const result = await sendEmail(
      m.email as string,
      "Your FORGE FITNESS member portal login",
      emailShell("Your member portal is ready",
        `<p>Hi ${m.full_name}, welcome to FORGE FITNESS.</p>` +
        `<p>Your roll number is <strong>${formatRoll(m.roll_number)}</strong>. Sign in to your member portal here:<br>` +
        `<a href="${portalUrl}">${portalUrl}</a></p>` +
        `<p>Your temporary password is <strong>${DEFAULT_TEMP_PASSWORD}</strong>. ` +
        `You will be asked to change it the first time you sign in.</p>` + ptHtml +
        `<p>In the portal you can see your plan, membership expiry, payment history and gym announcements, and request a renewal on WhatsApp.</p>`),
      `Hi ${m.full_name}, welcome to FORGE FITNESS.\n\nYour roll number is ${formatRoll(m.roll_number)}. Sign in to your member portal at ${portalUrl}\n\nYour temporary password is ${DEFAULT_TEMP_PASSWORD}. You will be asked to change it the first time you sign in.${ptText}\n\nIn the portal you can see your plan, membership expiry, payment history and gym announcements, and request a renewal on WhatsApp.`,
    );
    await logIntegration("portal", "welcome_email", result.status === "sent" ? "success" : result.status, {
      entityType: "member", entityId: member.id, error: result.error,
    });
    return { ok: true, emailStatus: result.status };
  }
}

/**
 * Member-portal guard. The signed-in user must have a members row linked by
 * auth_user_id; staff logins (which have a profiles row but no member row)
 * are sent to the portal login, not into a member's portal.
 *
 * Data is fetched with the service-role client (server only) after the
 * user-scoped client has proven who the user is, so a member can never ask
 * for another member's row. RLS "own row" policies are the second layer for
 * any direct (non-app) access.
 */
export interface PortalData {
  member: Member;
  payments: Payment[];
  plans: Plan[];
  announcements: Announcement[];
  attendance: MemberAttendance;
  gym: { timings: string; address: string; phone: string };
}

export async function requireMember(allowChangePassword = false): Promise<PortalData> {
  const db = await supabaseServer();
  if (!db) redirect("/portal/login");
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/portal/login");

  const service = supabaseService();
  if (!service) redirect("/portal/login");
  const { data: m } = await service.from("members")
    .select("*").eq("auth_user_id", user.id).single();
  if (!m) redirect("/portal/login");
  const member = m as Member;

  if (member.must_change_password && !allowChangePassword) {
    redirect("/portal/change-password");
  }

  const [{ data: pays }, { data: plans }, { data: anns }, { data: settings }, attendance] = await Promise.all([
    service.from("payments").select("*").eq("member_id", member.id).order("paid_at", { ascending: false }),
    service.from("plans").select("*").eq("is_active", true).order("sort_order"),
    service.from("announcements").select("*").eq("is_active", true).order("created_at", { ascending: false }),
    service.from("settings").select("value").eq("key", "gym").single(),
    // Attendance degrades to available:false until its migration is run.
    getMemberAttendance(member.id),
  ]);

  const gymValue = (settings as { value?: Record<string, unknown> } | null)?.value;
  return {
    member,
    payments: (pays || []) as Payment[],
    plans: (plans || []) as Plan[],
    announcements: (anns || []) as Announcement[],
    attendance,
    gym: {
      timings: typeof gymValue?.timings === "string" ? gymValue.timings : "10 AM – 11 PM",
      address: typeof gymValue?.address === "string" ? gymValue.address : "DHA Phase 3, Lahore, Pakistan",
      phone: typeof gymValue?.phone === "string" ? gymValue.phone : "+92 309 9486187",
    },
  };
}
