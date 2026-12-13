# FORGE FITNESS — external build report

Built locally on 11–12 Dec 2026 (PKT). **Nothing was deployed, no accounts were created,
nothing was purchased, and no real emails or messages were sent by this build.**
Account creation and deployment are handled separately with Hamza approving in the browser.

## Decisions applied

- **No custom domain.** Free Vercel subdomain only (e.g. `forge-fitness.vercel.app` or the
  nearest available name), admin at `/admin`, login at `/login`. A domain is optional later.
- **Free Vercel + Supabase** accounts under `forgefitness1226@gmail.com` (Hamza approves signup).
- **Single admin login** (Hamza). No reception accounts required now; the admin/reception
  role system and database RLS are already built for later.
- **Email from Hamza's Gmail via SMTP app password** — no domain needed. Resend is optional
  later only, because Resend cannot send to members without a verified domain.

## Stack (actual installed versions)

Next.js 16.5.1 (App Router, TypeScript 5.9.3, Turbopack), React 19.3.1,
@supabase/supabase-js 2.120.0, @supabase/ssr 0.12.7, zod 4.6.7, nodemailer 10.6.6.
No Tailwind and no googleapis dependency — custom CSS, and Google Sheets via fetch + a
signed service-account JWT. Node 24 locally; `engines: >=20`.

## What works in code

1. **Public site** `/` — Hamza's logo, charcoal #192229 / steel / forge orange, Strength &
   Conditioning, all plans (admission 3,000; monthly 7,000; 3m 20,000; 6m 40,000; yearly
   84,000; PT 15,000 PKR), 10 AM–11 PM, DHA Phase 3 Lahore, WhatsApp +92 309 9486187, join
   form with live total + expiry. `POST /api/join` validates (zod), honeypot + per-IP hourly
   rate limit, inserts a **pending** member with the service role, returns no private data,
   and syncs to Google Sheets when configured. Without Supabase it returns a clear 503 with
   the WhatsApp number instead of pretending to save.
2. **Auth + roles** — Supabase Auth, no public sign-up. Role from `public.profiles`, checked
   in every page/server action/API **and** in Postgres RLS. Reception (if added later) can
   manage members/payments but is blocked from expenses, profit/loss, logs and deletes.
   Anon can read active plans only.
3. **Admin** — dashboard (today's collection, active/pending/expiring/expired, month P/L),
   members search/filter/CRUD, automatic expiry, record fee/renewal extending from
   `max(today, current expiry)`, payment history, WhatsApp renewal link, expenses CRUD
   (rent/salaries/electricity/other), monthly P/L with 6-month chart + table, daily report
   view, CSV export (members/payments/expenses), plan-price editing, connection status.
4. **Automations** — one Vercel cron (Hobby-friendly) `0 16 * * *` UTC = **9 PM PKT**:
   `GET /api/cron/daily` (CRON_SECRET, fails closed) emails members expiring in exactly
   2 days once each (unique reminder log), emails the admin daily report, and on the 1st
   also sends the previous month's profit/loss. `/api/cron/monthly` exists for manual runs.
   All business dates are Asia/Karachi. Email = Gmail SMTP primary, Resend fallback only if
   configured. Sheets sync upserts Members/Payments rows by database id; every integration
   writes success/failed/skipped to `integration_logs`, visible in Reports.
5. **Card payments** — manual card recording works. `/api/webhooks/payment-gateway` returns
   an honest 501 with the Safepay/PayFast extension design documented in code; it needs a
   merchant account and KYC. No fake gateway.
6. **Database** — 3 SQL migrations (schema, RLS + grants, seeds), indexes, updated-at
   triggers, reminder/report/integration logs, first-admin SQL in `supabase/README.md`.
7. **Security** — no secrets in code, service-role key server-only (verified: the only
   client components are the join form and login, neither imports it), cron secret,
   input validation, security headers, `poweredByHeader` off.

## Verified locally

- `npm install` clean; `npm run typecheck` passes; `npm run build` passes
  (13 routes + proxy, Turbopack, TypeScript check inside build).
- Date logic unit checks pass: monthly/yearly expiry, month-end clamp
  (31 Jan + 1 month = 28 Feb), 2-day reminder date, early renewal keeps remaining days,
  late renewal restarts from today, pending/expiring/expired states.
- Production server smoke test with **no env vars**: `/` 200 with correct gym facts/prices,
  `/admin` shows "Admin not connected yet" (no crash), invalid join 400, valid join 503
  with WhatsApp fallback, cron without secret 401, gateway 501, CSV export unauthenticated 401.

## NOT verified (needs Hamza's accounts)

- SQL has **not** been executed against a real Supabase project (no local Postgres here);
  it was written and reviewed against the app's exact schema contract. Run migrations in
  order in the Supabase SQL editor and fix anything the editor flags before going live.
- Live login, RLS behaviour with real users, join → pending → payment flow against Supabase.
- Gmail SMTP sending (needs 2-Step Verification + app password), Google Sheets sync
  (needs service account + shared Sheet), Vercel cron firing at 9 PM PKT.
- Free-tier limits change: Vercel Hobby cron timing can be approximate and Hobby is
  generally personal/non-commercial; Supabase free projects may pause when inactive.
  Check current plan terms at signup — a busy gym may eventually need paid tiers.

## Blocked on Hamza / next steps

1. Approve free **Supabase** + **Vercel** signup with `forgefitness1226@gmail.com`; pick the
   Vercel subdomain name.
2. Run the 3 SQL migrations, create his admin auth user + profile row (single admin).
3. Paste env vars into Vercel (see `.env.example`), deploy, test join/payment/report.
4. Enable Gmail 2-Step Verification and create an **App Password** for `SMTP_PASS`
   (paste into Vercel only, never chat/GitHub).
5. Optional: Google service account + Sheet for sync; existing member list for import;
   custom domain, Resend, reception logins, and a Safepay/PayFast merchant account later.

See `DEPLOYMENT.md` for the click-by-click and `SETUP_CHECKLIST.md` for exactly what
Hamza must provide.

## Vercel deployment status (2026-12-12 PKT)

- Connector: connected. Team **FORGE FITNESS** (`forge-fitness10`, `team_Oo3tD5i6x4k7ODXkc6xK8aWS`), Hobby. No purchases, no Pro upgrade, no GitHub, no custom domain/DNS changes.
- Project created: **forge-fitness** (`prj_VwNXPwZbbBO3onP4e0byoI5s7jqc`), framework Next.js.
- Method: live connector schemas — `upload_file` per file (base64 + SHA1 digest; CLI single-argument limit means files must be uploaded individually, not inlined en masse), then `create_deployment` with `requestBody.files` as SHA/size references, `target: production`. 35 files (app source, configs, package lock; excluded node_modules, .next, .env*, .git, docs and supabase/ SQL). Logo deployed as a web-sized 1000x1000 JPEG copy (~76 KB); original 2048x2048 file in `public/` unchanged. Manifest/scripts in `.deploy/`.
- Deployments: first `dpl_5bxGU5K9HuFMsiwEAUnjZdjtz5PF` READY; after setting the real site URL, second/current `dpl_83kxYwunEEv9efnr1e8MyhQB6ELz` READY (deployment hostname `forge-fitness-5am88l3hj-forge-fitness10.vercel.app`).
- **Live URL: https://forge-fitness-omega-one.vercel.app** (also https://forge-fitness-forge-fitness10.vercel.app). Note plain `forge-fitness.vercel.app` was not assigned.
- Verified live: public page loads with FORGE FITNESS Strength & Conditioning, DHA Phase 3 Lahore, 10 AM-11 PM, +92 309 9486187, logo image, admission PKR 3,000, monthly 7,000, 3 months 20,000, 6 months 40,000, yearly 84,000, personal training 15,000, join form fields and PKR 10,000 due-at-joining calculation. `/admin` correctly shows "Admin not connected yet".
- Env vars set (names only, production+preview): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SITE_URL`, `ADMIN_REPORT_EMAIL`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `CRON_SECRET` (randomly generated and stored encrypted in Vercel; value never printed/logged here).
- NOT live yet / blockers: Supabase project `vlhddrvyxhtllxrbjsze` exists but migrations have not been run and no API keys were available. Join form submissions, admin login/database, payments, reports, Sheets and email will not work until: (1) run the 3 migrations in `supabase/migrations/` in order in Supabase SQL editor, (2) create Hamza's admin auth user + profile, (3) add `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` to Vercel via a secure flow (never chat), (4) add Gmail `SMTP_PASS` app password securely, (5) redeploy and end-to-end test join -> pending -> payment, login/RLS, cron and email. Google Sheets sync remains optional later.
