"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireMember } from "@/lib/portal";
import { supabaseService } from "@/lib/supabase";

export type ProfileFormState = { ok: boolean; message: string } | null;

/**
 * Member self-service profile update (name + phone only).
 * Email is deliberately NOT editable here: it is tied to the member's
 * Supabase Auth login and to expiry-reminder delivery, so changing it
 * safely needs admin verification at reception. Plan/status/expiry are
 * gym-controlled and read-only in the portal.
 *
 * Ownership: requireMember() resolves the signed-in user to their own
 * members row (auth_user_id match); the update is additionally scoped by
 * both id and auth_user_id, so a member can never edit another member.
 * (RLS gives members select-own on `members`; writes go through this
 * server action with the service role, same pattern as requireMember.)
 */
const ProfileInput = z.object({
  full_name: z.string().trim().min(2, "Enter your full name").max(80, "Name is too long"),
  phone: z.string().trim().regex(/^[+\d][\d\s-]{9,17}$/, "Enter a valid mobile number"),
});

export async function updateProfile(
  _prev: ProfileFormState, f: FormData,
): Promise<ProfileFormState> {
  const { member } = await requireMember();
  const parsed = ProfileInput.safeParse({
    full_name: String(f.get("full_name") || ""),
    phone: String(f.get("phone") || ""),
  });
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message || "Please check your details." };
  }
  const service = supabaseService();
  if (!service) return { ok: false, message: "Portal is not connected yet. Please ask at reception." };

  const { error } = await service.from("members")
    .update({
      full_name: parsed.data.full_name,
      phone: parsed.data.phone.replace(/[\s-]/g, ""),
    })
    .eq("id", member.id)
    .eq("auth_user_id", member.auth_user_id);
  if (error) return { ok: false, message: "Could not save your profile. Please try again or ask at reception." };

  revalidatePath("/portal");
  revalidatePath("/portal/profile");
  return { ok: true, message: "Profile saved." };
}
