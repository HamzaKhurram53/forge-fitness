import { createSign } from "node:crypto";
import { env, logIntegration, sheetsConfigured } from "./supabase";
import type { Member, Payment } from "./types";

/**
 * Google Sheets sync via a service account, using plain fetch + a signed JWT
 * (no heavy googleapis dependency). The Sheet must be shared with the service
 * account email and contain `Members` and `Payments` tabs. Supabase remains
 * the source of truth; the Sheet is a readable copy. Failures are written to
 * integration_logs and shown in /admin/reports — never swallowed silently.
 */
let cachedToken: { value: string; expires: number } | null = null;

const b64url = (s: string | Buffer) =>
  Buffer.from(s).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

async function accessToken(): Promise<string> {
  if (cachedToken && cachedToken.expires > Date.now() + 60_000) return cachedToken.value;
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = b64url(JSON.stringify({
    iss: env.googleEmail, scope: "https://www.googleapis.com/auth/spreadsheets",
    aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600,
  }));
  const signer = createSign("RSA-SHA256");
  signer.update(`${header}.${claims}`);
  const jwt = `${header}.${claims}.${b64url(signer.sign(env.googleKey))}`;
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: jwt }),
  });
  if (!res.ok) throw new Error(`Google auth ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const data = (await res.json()) as { access_token: string; expires_in: number };
  cachedToken = { value: data.access_token, expires: Date.now() + data.expires_in * 1000 };
  return data.access_token;
}

async function sheetsApi(path: string, init: RequestInit = {}): Promise<Response> {
  const token = await accessToken();
  const res = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${env.googleSheetId}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...(init.headers || {}) },
  });
  if (!res.ok) throw new Error(`Sheets ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return res;
}

/** Upsert by column A (the database id), so retries never create duplicate rows. */
async function upsertRow(tab: string, id: string, row: (string | number | boolean | null)[], width: string) {
  const res = await sheetsApi(`/values/${encodeURIComponent(`${tab}!A:A`)}`);
  const data = (await res.json()) as { values?: string[][] };
  const values = data.values || [];
  const idx = values.findIndex((r) => r[0] === id);
  const body = JSON.stringify({ values: [row.map((v) => (v === null ? "" : v))] });
  if (idx >= 0) {
    const range = `${tab}!A${idx + 1}:${width}${idx + 1}`;
    await sheetsApi(`/values/${encodeURIComponent(range)}?valueInputOption=RAW`, { method: "PUT", body });
  } else {
    await sheetsApi(`/values/${encodeURIComponent(`${tab}!A:${width}`)}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, { method: "POST", body });
  }
}

export const MEMBER_HEADERS = ["id", "full_name", "phone", "email", "plan_slug", "status", "start_date", "expiry_date", "admission_paid", "source", "notes", "created_at"];
export const PAYMENT_HEADERS = ["id", "member_id", "member_name", "amount_pkr", "method", "plan_slug", "paid_at", "period_start", "period_end", "note"];

export async function syncMemberToSheet(m: Member): Promise<void> {
  // Not configured = nothing to sync. Do NOT write a "skipped" log row: that
  // was a database write on every single join for no user value.
  if (!sheetsConfigured()) return;
  try {
    await upsertRow("Members", m.id,
      [m.id, m.full_name, m.phone, m.email, m.plan_slug, m.status, m.start_date, m.expiry_date, m.admission_paid, m.source, m.notes, m.created_at], "L");
    await logIntegration("google_sheets", "sync_member", "success", { entityType: "member", entityId: m.id });
  } catch (e) {
    await logIntegration("google_sheets", "sync_member", "failed", { entityType: "member", entityId: m.id, error: e instanceof Error ? e.message : String(e) });
  }
}

export async function syncPaymentToSheet(p: Payment, memberName = ""): Promise<void> {
  // Not configured = nothing to sync, and no "skipped" log row (see above).
  if (!sheetsConfigured()) return;
  try {
    await upsertRow("Payments", p.id,
      [p.id, p.member_id, memberName, p.amount_pkr, p.method, p.plan_slug, p.paid_at, p.period_start, p.period_end, p.note], "J");
    await logIntegration("google_sheets", "sync_payment", "success", { entityType: "payment", entityId: p.id });
  } catch (e) {
    await logIntegration("google_sheets", "sync_payment", "failed", { entityType: "payment", entityId: p.id, error: e instanceof Error ? e.message : String(e) });
  }
}
