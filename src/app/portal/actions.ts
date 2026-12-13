"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import { env, supabaseServer, supabaseService } from "@/lib/supabase";
import { rollLookupCandidates } from "@/lib/roll";

/**
 * Member portal actions. Login is by roll number, never by email: the
 * member's email (real or the synthetic @members.forge.local one) is looked
 * up server-side and never shown to the browser.
 *
 * Security note: every failure returns the same generic message, so a
 * stranger cannot learn whether a roll number exists, whether a portal
 * login is set up for it, or whether the password was wrong.
 */

export type PortalFormState = { ok: boolean; message: string } | null;

const genericError = "Wrong roll number or password. If you do not have a portal login yet, ask at reception.";

const str = (f: FormData, k: string) => String(f.get(k) || "").trim();

export async function signInPortal(
  _prev: PortalFormState, f: FormData,
): Promise<PortalFormState> {
  // NOTE: per-IP rate limiting is not done here — server actions do not
  // receive the request IP, so an in-memory limiter like the join route's
  // cannot see who is calling. Brute-force protection therefore relies on
  // Supabase Auth's own protections until a route-handler/middleware limiter
  // is added (see the implementation report).
  const roll = str(f, "roll_number");
  const password = str(f, "password");
  if (!roll || !password) return { ok: false, message: genericError };

  const service = supabaseService();
  const db = await supabaseServer();
  if (!service || !db) return { ok: false, message: genericError };

  const { data: member } = await service.from("members")
    .select("id, roll_number, auth_user_id, must_change_password")
    .in("roll_number", rollLookupCandidates(roll)).limit(1).maybeSingle();
  if (!member?.auth_user_id) return { ok: false, message: genericError };

  const { data: authUser, error: userError } = await service.auth.admin.getUserById(member.auth_user_id);
  const email = authUser?.user?.email;
  if (userError || !email) return { ok: false, message: genericError };

  const { error } = await db.auth.signInWithPassword({ email, password });
  if (error) return { ok: false, message: genericError };

  revalidatePath("/portal");
  redirect(member.must_change_password ? "/portal/change-password" : "/portal");
}

export async function changeMemberPassword(
  _prev: PortalFormState, f: FormData,
): Promise<PortalFormState> {
  const current = str(f, "current_password");
  const next = str(f, "new_password");
  const confirm = str(f, "confirm_password");
  if (next.length < 8) return { ok: false, message: "New password must be at least 8 characters." };
  if (next !== confirm) return { ok: false, message: "New passwords do not match." };

  const db = await supabaseServer();
  const service = supabaseService();
  if (!db || !service) return { ok: false, message: "Portal is not connected yet. Please ask at reception." };
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/portal/login");

  const { data: authUser } = await service.auth.admin.getUserById(user.id);
  const email = authUser?.user?.email;
  if (!email) return { ok: false, message: "Could not verify your login. Please ask at reception." };

  // Verify the current password by signing in with it (anon client, no session kept).
  const checker = createClient(env.supabaseUrl, env.supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error: checkError } = await checker.auth.signInWithPassword({ email, password: current });
  if (checkError) return { ok: false, message: "Current password is wrong." };

  const { error } = await service.auth.admin.updateUserById(user.id, { password: next });
  if (error) return { ok: false, message: "Could not change the password. Please try again or ask at reception." };

  await service.from("members").update({ must_change_password: false }).eq("auth_user_id", user.id);
  revalidatePath("/portal");
  return { ok: true, message: "Password changed. You can now use your member portal." };
}

export async function signOutPortal() {
  const db = await supabaseServer();
  if (db) await db.auth.signOut();
  redirect("/portal/login");
}
