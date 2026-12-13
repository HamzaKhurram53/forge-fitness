# FORGE FITNESS — Website & Gym Management System

**Live application: https://forge-fitness-omega-one.vercel.app**

A public website and internal management system for **FORGE FITNESS, DHA Phase 3, Lahore, Pakistan**,
built as Hamza Khurram's (70177844, BS-RAI (A)) semester project: an AI-powered full-stack Node.js web application
(Next.js + Supabase + Vercel) with AI Coach, AI Form Check and AI Retention features.

- Phone / WhatsApp: **+92 309 9486187**
- Admin/report email: **forgefitness1226@gmail.com** (gym Gmail; member emails,
  expiry reminders and daily reports are sent from this address)
- Timings: **10 AM – 11 PM**

Semester-project documentation: [Proposal](docs/PROPOSAL.md) ·
[Design](docs/DESIGN.md) · [Problem diary](docs/PROBLEM_DIARY.md) ·
[Interviews](docs/INTERVIEWS.md) ·
[Test cases & AI evaluation](docs/TEST_CASES.md) ·
[Viva prep](docs/VIVA_PREP.md) ·
[Final report (PDF, 18 figures)](docs/FINAL_REPORT.pdf) ·
[Final report (DOCX)](docs/FINAL_REPORT.docx) ·
[Presentation (PPTX)](docs/PRESENTATION.pptx) · [Presentation (PDF)](docs/PRESENTATION.pdf)

## Evaluator test account

A dedicated instructor demo member exists on the live system: roll
number **FF0025** password **12345678** (pending, no payment recorded; portal, AI Coach and AI
Form Check all usable). The temporary password is supplied to the
instructor in the submitted copy only and is not published in this
repository; first login forces a password change. No test admin login is
provided — the admin account is the gym owner's private login, and admin
features (including AI Retention) are shown in the demo video/viva.

## AI-tool usage declaration

An AI coding assistant was used during development as a learning and
productivity aid — to help write, debug, test and deploy code under
Hamza's direction, and to draft documentation from the real codebase and
real test runs. Requirements, business decisions, pricing, testing on
real devices, and operation of the live gym are Hamza's. Test results in
the documentation were actually run and are recorded with dates in
`docs/TEST_CASES.md`; work not yet done (genuine member interviews, user
testing, demo video, problem diary, after-tuning AI retest) is marked
[TO COMPLETE] / [TO RUN] and no results are claimed for it. Hamza can
explain and modify the submitted code.

## Confirmed setup (Hamza's decisions)

- **No custom domain.** The site will use a **free Vercel subdomain** — e.g.
  `forge-fitness.vercel.app`, or a similar available name if that one is taken. Hamza signs in at
  **`/login`** and the dashboard is **`/admin`**. No domain purchase and no DNS work are required
  to launch (see "Optional later" in DEPLOYMENT.md).
- **One login only: Hamza, the admin.** No reception/staff logins for now. The role architecture
  and Row Level Security stay in the code so staff logins can be added later without a rebuild.
- **Email from Hamza's Gmail.** With no domain, domain email is impossible, so the implemented
  primary path is **Gmail SMTP with a Google App Password** (`smtp.gmail.com`, port 587,
  `SMTP_USER=forgefitness1226@gmail.com`). Reminders and reports therefore come *from* the gym Gmail
  address. Email verified working 13 Dec 2026 after regenerating the Gmail app
  password (welcome/portal-login emails, expiry reminders and daily reports send
  automatically). Resend is optional later only — it cannot send to members without a bought and
  verified domain (its shared sender only delivers to the account owner).
- **Free tiers.** Vercel + Supabase free plans and no domain, so the current setup should cost
  nothing to run — with the honest free-tier caveats in DEPLOYMENT.md (Vercel Hobby terms are
  generally personal/non-commercial, Supabase free projects may pause after inactivity, and
  Hobby cron may be limited/approximate). Verify the current plan terms before relying on them.
- **Google Sheets is optional but recommended.** The system works without it; syncs are logged
  as skipped until a service account is configured.

## Pricing (PKR)

| Item | Price |
|---|---:|
| Admission | 3,000 |
| Monthly | 7,000 |
| 3 months | 20,000 |
| 6 months | 40,000 |
| Yearly | 84,000 |
| Personal training | 15,000 |

Payment methods recorded: **cash, bank transfer, Easypaisa, JazzCash, card**.
Card payments are **recorded manually** (e.g. after using a physical POS).
There is **no live online payment gateway** — see Limitations.

Monthly expenses tracked: **rent, salaries, electricity** (plus any other expense entered, if the UI allows it).

## What it does

- **Public site + join form (`/`)** — gym info, pricing, timings, contact, and a join form.
  Submitting it calls `/api/join` and creates a **pending** member. A pending member is
  not an active, paid member until Hamza approves them and records payment.
- **Login (`/login`)** — Supabase Auth email/password. Currently a single admin login (Hamza).
  No public sign-up.
- **Admin dashboard (`/admin`)** — overview: active / expiring / expired / pending members,
  recent payments, and money summaries.
- **Members (`/admin/members`, `/admin/members/[id]`)** — search and filter members, view a
  member, approve pending joins, edit details, record / renew payments, and see membership
  start and end dates.
- **Expenses & profit/loss (`/admin/expenses`)** — admin only. Record rent, salaries,
  electricity, and see profit/loss for a period.
- **Reports (`/admin/reports`)** — daily and monthly views (joins, payments, expiries,
  financial totals).
- **Settings (`/admin/settings`)** — admin only.
- **Automated jobs (Vercel Cron)** — date logic is in **Asia/Karachi** time; the cron schedule in
  `vercel.json` itself is in **UTC** (that is how Vercel Cron works), so don't "fix" the UTC hour
  without converting. There is deliberately **one scheduled job**, which suits free-plan limits:
  - **Daily, 16:00 UTC = 9:00 PM PKT** (`/api/cron/daily`, the only cron in `vercel.json`) — flag
    members expiring soon / expired, email members **2 days before** their membership ends (when
    they have an email address and email is configured), and send Hamza the daily report.
  - **On the 1st of the month (Asia/Karachi), that same daily run also sends the previous month's
    summary**, including profit/loss. There is no separate scheduled monthly cron;
    `/api/cron/monthly` exists only as a manual/extra trigger (cron secret required).
  - Free-tier warning: Vercel Hobby cron may be limited (e.g. daily only, limited number of jobs)
    and the exact run time may be approximate rather than to the minute. Check
    Vercel → Project → Settings → Cron Jobs after deploying, and verify the current plan limits.
    If a run is missed or email fails, the data is still in **`/admin/reports`** — check the month
    there manually rather than assuming an email ran.
- **Google Sheets sync (optional)** — members and payments are mirrored to a Google Sheet (tabs
  **Members** and **Payments**) using a Google service account, so Hamza has a familiar
  spreadsheet copy. **Supabase is the source of truth**; editing the Sheet does not update the app.
- **Email via Gmail SMTP** — member expiry reminders and admin reports, sent from
  forgefitness1226@gmail.com using a Google App Password.

## AI features

Three AI features (added 2026-12-13) use the **Groq API**
(`AI_API_KEY` / `AI_MODEL`, server-only env vars; free tier;
`openai/gpt-oss-120b` for text, `qwen3.8-27b` for vision — switched from
Google Gemini on 13 Dec 2026 after Google blocked free-tier keys). All provider
code lives in `src/lib/ai.ts`; versioned system prompts in
`src/lib/prompts.ts`; zod input/output schemas and data access in
`src/lib/ai-features.ts`. Every feature follows the same pipeline:
auth → server-side input validation (zod) → per-user daily limit →
prepare with stored history/context → AI call → output verified with a
zod schema (one stricter retry) → result + model + timestamp stored →
designed UI with feedback buttons (feedback measures AI quality).

- **AI Coach** (`/portal/coach`, members) — goal, experience, days/week,
  equipment, limitations, body stats and diet preference in; a structured
  weekly workout + nutrition plan out, personalised with the member's
  attendance streak/visits and previous plan. Plans are saved to
  `ai_plans` with history and "fits me / not quite" feedback. Limit:
  5 plans/day/member. Pakistani-food, budget-aware nutrition; general
  fitness information, not medical advice.
- **AI Form Check** (`/portal/form-check`, members) — exercise + photo in
  (compressed to max 1280px JPEG in the browser); form score, what's good,
  corrections with coaching cues and safety warnings out. Unclear photos
  return low confidence with retake advice. Results saved to
  `ai_form_checks` with "accurate / not accurate" feedback. Limit:
  10 checks/day/member. **Photos are analysed and discarded — never
  stored.**
- **AI Retention** (`/admin/retention`, admin only) — attendance trend,
  streak, days since last check-in and days to expiry are computed
  server-side per member; the AI flags at-risk members with reasons, a
  suggested action and a drafted WhatsApp message (sent by the owner via
  a wa.me link built from the database phone). Runs saved to
  `ai_retention_runs`. Limit: 10 runs/day. AI suggestion only — the owner
  decides.

**Privacy:** member phone, email and roll number are never sent to the AI
provider. Coach context is goal inputs + attendance aggregates; retention
sends names + signals only. If `AI_API_KEY` is not set, the AI pages show
a friendly "being set up" message instead of crashing. Database tables:
migration `supabase/migrations/20261213000008_ai_features.sql` (RLS:
members see only their own rows; retention is admin-only).

## Roles (architecture — single admin in use)

Only Hamza's admin login is set up now. The code and database already support a restricted
reception role for later:

| Capability | Admin (Hamza) | Reception (later, not set up) |
|---|:---:|:---:|
| View / add / edit members, approve joins | Yes | Yes |
| Record payments and renewals | Yes | Yes |
| View expenses | Yes | **No** |
| View profit/loss and financial totals | Yes | **No** |
| Settings | Yes | **No** |

This is enforced in **two places**: on the server (routes/actions check the role) and in the
database (Supabase Row Level Security). Hiding a menu item alone would not be security.
No staff steps are needed to launch; adding reception logins later is a small job, not a rebuild.

## Stack

- **Next.js** (App Router) + **TypeScript**
- **Supabase** — Postgres database, Auth, Row Level Security (RLS)
- **Vercel** — hosting on a free `*.vercel.app` subdomain, plus Cron
- **Gmail SMTP** (nodemailer) — transactional email, implemented and primary. **Resend** code
  exists as an optional later path, usable only with a bought and verified domain.
- **Google Sheets API** — via a Google Cloud service account (optional)

## Local development

Prerequisites: Node.js (current LTS) and npm. A Supabase project is needed for real data —
see [DEPLOYMENT.md](DEPLOYMENT.md); you can use that same project for local testing,
or a separate throwaway project so test members never mix with real ones.

```bash
npm install
cp .env.example .env.local
# Fill in .env.local with your own values. Never commit .env.local.
npm run dev
```

Then open <http://localhost:3000>.

Other commands:

```bash
npm run build       # production build — run this before deploying
npm run typecheck   # TypeScript check with no output files
npm run start       # run the production build locally (after npm run build)
```

> If a script name differs in `package.json`, `package.json` wins — check its `scripts` section.

Cron endpoints will not fire on their own locally. To test one, call it manually with the
cron secret header (see DEPLOYMENT.md, Testing checklist) — and use test members and your own
email address, never real members.

## Environment variables

See [.env.example](.env.example) for the full annotated list. Exactly these:

`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`,
`NEXT_PUBLIC_SITE_URL`, `CRON_SECRET`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`,
`EMAIL_FROM` (optional), `ADMIN_REPORT_EMAIL`, `GOOGLE_SERVICE_ACCOUNT_EMAIL`,
`GOOGLE_PRIVATE_KEY`, `GOOGLE_SHEET_ID`, `RESEND_API_KEY` (optional later, blank for now),
`PAYMENT_GATEWAY_WEBHOOK_SECRET` (optional), and `AI_API_KEY` / `AI_MODEL`
(Groq, server-only; if `AI_API_KEY` is blank the AI pages show a
friendly "being set up" message).

`GOOGLE_PRIVATE_KEY` must stay on one line in quotes with literal `\n` sequences; the app
converts `\n` back to real newlines at runtime.

## Project structure

```
.
├── README.md / DEPLOYMENT.md / SETUP_CHECKLIST.md
├── .env.example            # template only — no real secrets
├── vercel.json             # Vercel Cron schedules (UTC)
├── public/                 # static assets
├── src/
│   ├── app/
│   │   ├── page.tsx        # / public site + join form
│   │   ├── login/          # /login
│   │   ├── admin/          # /admin, members, members/[id], expenses, reports, settings
│   │   └── api/            # /api/join, cron jobs, /api/webhooks/payment-gateway
│   └── lib/                # Supabase clients, email (Gmail SMTP primary), Sheets, pricing/dates, auth helpers
└── supabase/
    ├── README.md           # how to run the SQL and create the first admin
    └── migrations/         # SQL: tables, RLS policies, roles — run in filename order
```

Exact file names inside `src/` follow the code; the routes above are the contract.

## Graceful degradation (missing integrations)

The app is built so a missing integration does not take the whole gym system down:

- **No Gmail SMTP app password** — members, payments, and reports in the dashboard still work;
  reminder and report emails are skipped and logged instead of crashing the job. Nobody is
  emailed until `SMTP_USER` / `SMTP_PASS` are set in Vercel.
- **No Google Sheets credentials / Sheet ID** — the database remains fully functional; the
  Sheets mirror is logged as skipped. Configure it later and sync going forward (don't assume
  old rows backfill unless a re-sync is run).
- **No Resend key** — normal and expected in the current no-domain setup. Leave it blank.
- **No payment gateway secret** — normal. All payments are recorded manually.
- **No Supabase variables** — this one is *not* optional. Without Supabase there is no database
  or login, so data pages cannot work. Configure Supabase first.

Always check Vercel → Project → Logs after a cron run to see what was sent, skipped, or failed.
"Skipped because not configured" in a log is expected during setup, not an error to ignore forever.

## Limitations — please read

- **No live online payments.** Easypaisa, JazzCash, bank, cash, and card are *recorded* by
  Hamza after the money is received; the website does not collect money and does not know a
  transfer arrived until a human enters it. `/api/webhooks/payment-gateway` is a documented
  **501 (Not Implemented) extension point** for a future Safepay or PayFast integration. It
  needs a merchant account, merchant credentials, signature verification, and testing before
  it can accept a single rupee. Do not tell members they can pay online until that work is done.
- **Join form ≠ membership.** It creates a pending record. Hamza must confirm identity/payment
  and approve. Expect some spam or duplicate submissions; review pending members daily.
- **Gmail sending limits.** A normal Gmail account is capped at roughly **500 recipients/day**,
  bulk-looking mail can be flagged as spam, and the **From address shows forgefitness1226@gmail.com**.
  That is fine for one gym's reminders and reports; it is **not** a marketing/newsletter tool,
  and member replies land in the gym inbox.
- **Email depends on member emails.** Members who give no email, a wrong email, or whose mail
  goes to spam will not get the 2-day reminder. WhatsApp reminders are not automated here.
- **Free-tier realities.** Supabase free projects may **pause after a period of inactivity**
  (the site then fails until the project is restored in the dashboard), and backup coverage on
  free plans is limited. Vercel Hobby cron may be limited to daily jobs with approximate timing,
  and Hobby is generally intended for personal/non-commercial use — a running business may
  eventually need Vercel Pro. No prices are quoted here; check both providers' current plan
  pages and terms.
- **Sheets is a copy, not a database.** Don't edit the Sheet expecting the app to change, and
  don't delete tabs/headers the sync expects (`Members`, `Payments`).
- **Profit/loss is only as honest as the entries.** Unrecorded cash, missing electricity bills,
  or salaries paid outside the system will make P/L wrong. This is a gym operations tool, not
  audited accounting or tax software.
- **Backups are the owner's responsibility.** Know what your Supabase plan includes and export
  CSVs regularly (DEPLOYMENT.md → Backups).
- **One gym, one timezone, PKR.** Multi-branch, classes/booking, attendance/biometrics,
  trainer commissions, and member self-service logins are not in this scope.

## Security basics

- Never share or commit `SUPABASE_SERVICE_ROLE_KEY`, `SMTP_PASS` (the Gmail app password),
  `GOOGLE_PRIVATE_KEY`, or `CRON_SECRET`. The service-role key bypasses RLS — anyone with it
  has the whole database. The app password can send mail as Hamza.
- One admin login, Hamza's only. Never share the admin password — if someone else needs access
  later, give them their own reception login instead.
- Use a strong, unique admin password stored in a password manager, and turn on 2-factor
  authentication on Google, Supabase, and Vercel.

## Costs

**Current setup: free tiers + no domain** — Vercel Hobby, Supabase free, Gmail SMTP, and
(optional) Google Sheets. No card should be needed to launch. Possible *later* cost categories,
with no prices quoted because they change: a custom domain and its annual renewal, Vercel Pro
(if Hobby's commercial-use terms or cron limits bite), a paid Supabase plan (no pausing, real
backups), a transactional email service such as Resend once a domain exists, payment-gateway
merchant/transaction fees if online payments are added, and developer time. Check each
provider's current pricing page before committing to anything.
