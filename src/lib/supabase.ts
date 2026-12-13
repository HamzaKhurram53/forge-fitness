import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

/**
 * Environment access is centralised here. Missing integrations return null
 * so the UI can show a visible "not connected" state instead of crashing —
 * they are never silently pretended to work.
 */
export const env = {
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL || "",
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "",
  serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || "",
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
  cronSecret: process.env.CRON_SECRET || "",
  resendKey: process.env.RESEND_API_KEY || "",
  smtpHost: process.env.SMTP_HOST || "smtp.gmail.com",
  smtpPort: Number(process.env.SMTP_PORT || 465),
  smtpUser: process.env.SMTP_USER || "",
  smtpPass: process.env.SMTP_PASS || "",
  emailFrom: process.env.EMAIL_FROM || "",
  adminReportEmail: process.env.ADMIN_REPORT_EMAIL || "forgefitness1226@gmail.com",
  googleEmail: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL || "",
  googleKey: (process.env.GOOGLE_PRIVATE_KEY || "").replace(/\\n/g, "\n"),
  googleSheetId: process.env.GOOGLE_SHEET_ID || "",
  gatewayWebhookSecret: process.env.PAYMENT_GATEWAY_WEBHOOK_SECRET || "",
  // AI provider (Google Gemini). Server only — never NEXT_PUBLIC_.
  aiApiKey: process.env.AI_API_KEY || "",
  aiModel: process.env.AI_MODEL || "gemini-3.5-flash-lite",
};

export const supabaseConfigured = () => Boolean(env.supabaseUrl && env.supabaseAnonKey);
export const serviceConfigured = () => Boolean(env.supabaseUrl && env.serviceRoleKey);
export const smtpConfigured = () => Boolean(env.smtpUser && env.smtpPass);
export const resendConfigured = () => Boolean(env.resendKey && env.emailFrom);
export const emailConfigured = () => smtpConfigured() || resendConfigured();
export const sheetsConfigured = () => Boolean(env.googleEmail && env.googleKey && env.googleSheetId);
export const aiConfigured = () => Boolean(env.aiApiKey);

export function integrationStatus() {
  return [
    { name: "Supabase database & logins", ok: supabaseConfigured(), hint: "NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY" },
    { name: "Supabase service role (join form, cron)", ok: serviceConfigured(), hint: "SUPABASE_SERVICE_ROLE_KEY — server only, never share" },
    { name: "Email (Gmail SMTP, or Resend later)", ok: emailConfigured(), hint: "SMTP_USER / SMTP_PASS (Gmail app password). Resend needs a verified domain." },
    { name: "Google Sheets sync", ok: sheetsConfigured(), hint: "GOOGLE_SERVICE_ACCOUNT_EMAIL / GOOGLE_PRIVATE_KEY / GOOGLE_SHEET_ID" },
    { name: "Cron secret", ok: Boolean(env.cronSecret), hint: "CRON_SECRET" },
    { name: "AI features (Google Gemini)", ok: aiConfigured(), hint: "AI_API_KEY / AI_MODEL — server only, never share" },
    { name: "Online card gateway", ok: false, hint: "Not live — needs a Safepay/PayFast merchant account (see DEPLOYMENT.md)" },
  ];
}

/**
 * Plain anon client with no cookies. Used only for public data (active
 * plans on the homepage) so that page can be statically rendered — the
 * cookie-based client below opts any page that uses it into dynamic
 * rendering, which was forcing a database round trip on every visit.
 */
export function supabaseAnon(): SupabaseClient | null {
  if (!supabaseConfigured()) return null;
  return createClient(env.supabaseUrl, env.supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** User-scoped client: every query runs under Supabase RLS as the signed-in staff member. */
export async function supabaseServer(): Promise<SupabaseClient | null> {
  if (!supabaseConfigured()) return null;
  const store = await cookies();
  return createServerClient(env.supabaseUrl, env.supabaseAnonKey, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try { list.forEach(({ name, value, options }) => store.set(name, value, options)); }
        catch { /* read-only in Server Components; the proxy/login refreshes the session */ }
      },
    },
  });
}

/**
 * Service-role client. SERVER ONLY — bypasses RLS, so it is used exclusively
 * for the validated public join endpoint, cron jobs and integration logging.
 * The key must never be prefixed NEXT_PUBLIC_ or sent to a browser.
 */
export function supabaseService(): SupabaseClient | null {
  if (!serviceConfigured()) return null;
  return createClient(env.supabaseUrl, env.serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function logIntegration(
  integration: string, action: string, status: "success" | "failed" | "skipped",
  opts: { entityType?: string; entityId?: string; error?: string; payload?: unknown } = {},
) {
  const db = supabaseService();
  if (!db) return;
  try {
    await db.from("integration_logs").insert({
      integration, action, status,
      entity_type: opts.entityType ?? null, entity_id: opts.entityId ?? null,
      error: opts.error ?? null, payload: opts.payload ?? null,
    });
  } catch { /* logging must never break the user-facing operation */ }
}
