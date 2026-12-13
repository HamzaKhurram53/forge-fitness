import { NextResponse, after } from "next/server";
import { z } from "zod";
import { addMonths, todayKarachi } from "@/lib/dates";
import { getPlans, insertMember, personalTrainingPrice } from "@/lib/data";
import { pkr } from "@/lib/config";
import { setupPortalLoginForMember } from "@/lib/portal";
import { syncMemberToSheet } from "@/lib/sheets";
import { supabaseService } from "@/lib/supabase";
import type { Member } from "@/lib/types";

export const runtime = "nodejs";

const schema = z.object({
  full_name: z.string().trim().min(2).max(80),
  phone: z.string().trim().regex(/^[+\d][\d\s-]{9,17}$/, "Enter a valid mobile number"),
  email: z.string().trim().email().max(160),
  plan_slug: z.enum(["monthly", "quarterly", "half_yearly", "yearly"]),
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  personal_training: z.boolean().optional().default(false),
  website: z.string().optional(), // honeypot: real people never fill this
});

/** Best-effort per-instance rate limit; pair with Vercel firewall rules if spam appears. */
const hits = new Map<string, { count: number; reset: number }>();
function rateLimited(ip: string) {
  const now = Date.now();
  const cur = hits.get(ip);
  if (!cur || cur.reset < now) { hits.set(ip, { count: 1, reset: now + 60 * 60 * 1000 }); return false; }
  cur.count += 1;
  return cur.count > 5;
}

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (rateLimited(ip))
    return NextResponse.json({ error: "Too many requests from this connection. Please WhatsApp us on +92 309 9486187." }, { status: 429 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Please check the form." }, { status: 400 });
  const d = parsed.data;
  if (d.website) return NextResponse.json({ message: "Thanks — we will be in touch." }); // bot: pretend success
  if (d.start_date < todayKarachi())
    return NextResponse.json({ error: "Start date cannot be in the past." }, { status: 400 });

  const db = supabaseService();
  if (!db)
    return NextResponse.json(
      { error: "Online joining is not connected yet. Please WhatsApp us on +92 309 9486187 and we will add you at reception." },
      { status: 503 },
    );

  const plans = await getPlans(db);
  const plan = plans.find((p) => p.slug === d.plan_slug);
  if (!plan?.duration_months) return NextResponse.json({ error: "That plan is not available." }, { status: 400 });
  const admissionPrice = plans.find((p) => p.slug === "admission")?.price_pkr ?? 3000;
  const ptPrice = d.personal_training ? personalTrainingPrice(plans) : 0;
  const totalDue = plan.price_pkr + admissionPrice + ptPrice;

  // A public join is PENDING until staff confirm payment at reception.
  // No member data is ever returned to the browser. insertMember retries
  // without the personal_training flag if that column does not exist yet,
  // so the join never fails because of the PT checkbox.
  const { data, error } = await insertMember(db, {
    full_name: d.full_name, phone: d.phone.replace(/[\s-]/g, ""), email: d.email.toLowerCase(),
    plan_slug: d.plan_slug, status: "pending", start_date: d.start_date,
    expiry_date: addMonths(d.start_date, plan.duration_months), source: "public",
    personal_training: d.personal_training,
  });
  if (error) {
    // Log the real Supabase error server-side only; the browser still gets
    // the generic message so no internals leak to the public join form.
    console.error("join insert failed", { code: error.code, message: error.message, details: error.details, hint: error.hint });
    return NextResponse.json({ error: "We could not save that. Please WhatsApp us instead." }, { status: 500 });
  }

  // Sheets sync and portal setup run AFTER the response is sent, so the
  // member never waits on them. Portal setup creates the member's login
  // (temporary password 12345678) and emails them their roll number +
  // password; it logs success/failure to integration_logs on its own.
  after(async () => {
    await syncMemberToSheet(data as Member);
    await setupPortalLoginForMember(data as Member);
  });
  return NextResponse.json({
    message: `Welcome to FORGE FITNESS, ${d.full_name.split(" ")[0]}. Your ${plan.name} request is in${d.personal_training ? " with personal training included" : ""} — total due at joining is ${pkr(totalDue)} (${pkr(plan.price_pkr)} plan + ${pkr(admissionPrice)} admission${d.personal_training ? ` + ${pkr(ptPrice)} personal training` : ""}). Visit us in DHA Phase 3 (10 AM – 11 PM) to pay and activate it, or WhatsApp +92 309 9486187.`,
  });
}
