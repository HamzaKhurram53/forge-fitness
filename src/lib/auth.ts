import { cache } from "react";
import { redirect } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseServer } from "./supabase";
import type { Profile, Role } from "./types";

export interface Staff { db: SupabaseClient; profile: Profile }

/**
 * Returns the signed-in staff member, or null. Role comes from public.profiles, never from the client.
 *
 * Wrapped in React cache(): the admin layout AND the page both call this on
 * every load, and without caching each call re-validated the session and
 * re-read the profile — the same two database round trips twice per page.
 * Cached per request, so layout + page share one auth check.
 */
export const getStaff = cache(async (): Promise<Staff | null> => {
  const db = await supabaseServer();
  if (!db) return null;
  const { data: { user } } = await db.auth.getUser();
  if (!user) return null;
  const { data } = await db.from("profiles").select("id,email,full_name,role").eq("id", user.id).single();
  if (!data) return null; // authenticated but not provisioned as staff
  return { db, profile: data as Profile };
});

/** Page guard. `role: "admin"` also blocks reception server-side (RLS blocks the data too). */
export async function requireStaff(role?: Role): Promise<Staff> {
  const staff = await getStaff();
  if (!staff) redirect("/login");
  if (role === "admin" && staff.profile.role !== "admin") redirect("/admin?denied=1");
  return staff;
}

/** Server-action / API guard: throws instead of redirecting so callers can return a clean error. */
export async function assertStaff(role?: Role): Promise<Staff> {
  const staff = await getStaff();
  if (!staff) throw new Error("Not signed in.");
  if (role === "admin" && staff.profile.role !== "admin")
    throw new Error("Admin access only. Reception staff cannot view expenses or profit/loss.");
  return staff;
}
