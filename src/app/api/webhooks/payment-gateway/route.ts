import { NextResponse } from "next/server";

export const runtime = "nodejs";

/**
 * EXTENSION POINT — online card payments are NOT live.
 *
 * Cash / bank / Easypaisa / JazzCash / card taken at reception are recorded
 * manually in the admin (one tap, expiry extends automatically). No system
 * can detect cash, and this endpoint deliberately does not fake a gateway.
 *
 * To take cards online later, Hamza needs a merchant account with a Pakistani
 * gateway such as Safepay or PayFast (business KYC, bank account, fees), then:
 *   1. Create a checkout session server-side with the gateway's API keys.
 *   2. Verify the webhook signature here using PAYMENT_GATEWAY_WEBHOOK_SECRET.
 *   3. On a verified "paid" event, insert into public.payments and extend
 *      members.expiry_date from max(today, current expiry) — exactly like
 *      recordPayment() in src/app/admin/actions.ts — keyed by the gateway
 *      transaction id so retries stay idempotent.
 * Until those credentials exist this returns 501.
 */
export async function POST() {
  return NextResponse.json(
    { error: "Online card gateway not configured. A Safepay/PayFast merchant account is required; manual card recording works in the admin." },
    { status: 501 },
  );
}
