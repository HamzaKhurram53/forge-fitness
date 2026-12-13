# FORGE FITNESS — Deployment Guide

Click-by-click, written for Hamza. This follows the confirmed decisions: **free Vercel subdomain,
no custom domain, one admin login (Hamza only), email from Hamza's Gmail, free tiers.**

> **Current status: nothing is deployed and no accounts have been created yet.**
> Hamza has approved creating free **Supabase** and **Vercel** accounts with
> **forgefitness1226@gmail.com**, with **him approving the sign-ups in the browser**. That browser
> sign-up will be done together with him — nobody creates an account in his name behind his back,
> and no card is needed for this setup. Hamza types/approves his own passwords and verification
> codes; passwords and codes never go in chat.

**What you are building:** a public website + join form for FORGE FITNESS (DHA Phase 3, Lahore;
+92 309 9486187; 10 AM – 11 PM) on a free address like `https://forge-fitness.vercel.app`,
Hamza's admin system at `/admin` (sign in at `/login`), member expiry emails 2 days before a
membership ends, a daily report and monthly profit/loss summary to **forgefitness1226@gmail.com**, and
— optionally — a Google Sheet copy of members and payments.

**Order:** Supabase first (database + Hamza's login), then the Gmail app password, then Vercel
(where all the keys go), then testing. Google Sheets can be added at the end or weeks later.
**There is no domain step and no DNS step.** Dashboard buttons move around over time; if a label
below differs slightly from what you see, follow the meaning, not the exact words.

**Simplest deploy path (chosen):** no GitHub account needed to launch. The project folder is
deployed straight to Vercel with the Vercel CLI (`npx vercel`), signed in to Hamza's Vercel
account with his approval, and the keys are pasted into Vercel's dashboard. Fewer accounts,
fewer passwords. GitHub can be added later if code history / one-click updates are wanted
(see Optional later).

---

## Step 0 — Before the browser session (5 minutes)

1. Have **forgefitness1226@gmail.com** open — both sign-ups use it, and verification links/codes land there.
2. Pick the **Vercel subdomain name** you want, plus fallbacks. First choice: `forge-fitness`
   (→ `forge-fitness.vercel.app`). If it is taken, try e.g. `forge-fitness-lahore`,
   `forgefitness-dha`, `forge-fitness-dha3`. The project name you choose in Vercel becomes the
   subdomain, so this is the address members will see — short and easy to say on a phone call.
3. Decide where passwords live (a password manager, ideally). You will create: a Supabase
   account password, a Supabase database password, the gym **admin login password**, and a
   Gmail app password will be generated for you. All different, none shared in chat.
4. Turn on **2-Step Verification on the Google account** if it isn't already (Step 4 needs it).

No card, no domain name decision, no staff list. See [SETUP_CHECKLIST.md](SETUP_CHECKLIST.md).

## Step 1 — Supabase account (free) — Hamza approves in the browser

1. Go to **supabase.com** → **Start your project / Sign up**.
2. Choose **continue with email** (not GitHub — we're keeping accounts to a minimum).
   Enter **forgefitness1226@gmail.com**. **Hamza creates and types the account password himself**
   (or approves it in the browser) and saves it in his password manager.
3. Open Gmail, find Supabase's verification email, and click the confirm link (or enter the code
   if one is shown). Hamza does this approval himself.
4. If asked, create an **organization** — name it e.g. `FORGE FITNESS`, plan **Free**. Skip any
   upsell / "add a card" screens; the free plan is the decision.
5. Turn on two-factor authentication in account settings if offered.

## Step 2 — Supabase project (database + login)

1. Click **New project**. Name: `forge-fitness`.
2. **Database password:** Hamza generates/creates a strong one and saves it in his password
   manager. You rarely need it, but losing it is a bad day. It is *not* the gym admin password.
3. **Region:** pick the region closest to Pakistan offered on the free plan (a South Asia /
   Singapore region if available). Closer = faster dashboard in Lahore. Region usually can't be
   changed later.
4. Click **Create new project** and wait for provisioning to finish.
5. Go to **Project Settings → API** (newer dashboards: **Settings → API Keys**). Note three
   values for Step 5 — copy them straight into Vercel/password manager, never into chat:
   - Project URL → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon` / publishable key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` key → `SUPABASE_SERVICE_ROLE_KEY` ⚠️ **Secret. See Security warnings.**

## Step 3 — Run the SQL and create Hamza's admin login

Full detail is in [`supabase/README.md`](supabase/README.md); that file wins if anything differs.

1. In Supabase, open **SQL Editor** (left sidebar).
2. Open each file in `supabase/migrations/` **in filename order**, paste its full contents into the
   SQL Editor, and click **Run**. One file at a time. Do not skip files and do not run them out of
   order. If a file errors, stop and fix that error before running the next one.
3. Confirm in **Table Editor** that the tables exist, and that Row Level Security is **enabled**
   on the member, payment, expense, and profile tables. RLS off = your data may be readable with
   the public key.
4. **Create the single admin login** exactly as `supabase/README.md` describes:
   - **Authentication → Users → Add user**: email **forgefitness1226@gmail.com** and a strong password
     **Hamza creates/types himself** — this is the password he will use at `/login` every day.
     Tick **Auto Confirm User** so it works immediately.
   - Run the small SQL snippet from `supabase/README.md` that gives that user the `admin` role
     (a login alone is not an admin — the role row is what grants access). If it reports 0 rows,
     the auth user doesn't exist yet or the email was typed differently.
5. In **Authentication → Sign In / Providers → Email**, switch **off** "Allow new users to sign
   up" as `supabase/README.md` instructs. The public join form creates a pending *member*, never
   a login.
6. That's all the logins. **No reception accounts now** — the role system stays in the code for later.
7. Keep the admin password only in Hamza's password manager. Write it down nowhere else.

## Step 4 — Gmail app password (email, no domain needed)

There is no domain, so there is no domain email address. The implemented primary path sends
reminders and reports from **Hamza's own Gmail** over SMTP, using a Google **App Password** —
a 16-character code that only lets this app send mail, and can be revoked any time without
changing the Gmail password.

1. Sign in to **myaccount.google.com** as forgefitness1226@gmail.com.
2. **Security → 2-Step Verification** → turn it **on** if it isn't already (app passwords do not
   exist without it). Finish Google's setup (phone prompt / codes — Hamza approves these himself).
3. Go back to **Security → App passwords** (if you can't see it, use the settings search box and
   type "App passwords"; Google may ask for the Gmail password again — Hamza types it).
4. In the name box type **`FORGE FITNESS`** → click **Create**.
5. Google shows a **16-character app password** (displayed in groups, with spaces for readability).
   This is shown **once**. It goes **only** into Vercel as `SMTP_PASS` in Step 5 (16 characters,
   without the display spaces) — and, if Hamza wants a copy, his password manager.
   **Never in chat, WhatsApp, GitHub, email, or a screenshot.**
6. Click **Done**. To revoke it later: same App passwords page → delete `FORGE FITNESS`, then
   create a fresh one and update Vercel.

The email settings are exactly:

```
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=forgefitness1226@gmail.com
SMTP_PASS=<the 16-character Google App Password>
EMAIL_FROM=            (optional — defaults to FORGE FITNESS <forgefitness1226@gmail.com>)
ADMIN_REPORT_EMAIL=forgefitness1226@gmail.com
```

**Honest limits of Gmail sending:** a normal Gmail account is capped at roughly **500
recipients/day**; bulk-looking mail can be **flagged as spam** or temporarily blocked; the
**From address shows forgefitness1226@gmail.com**, and member replies land in Hamza's personal inbox.
For one gym's 2-day reminders plus a daily and monthly report, that is plenty. It is **not** for
marketing blasts or newsletters — don't use it that way, or Google may restrict the account.

> **Why not Resend?** Resend **cannot send to members without a bought and verified domain**
> (SPF/DKIM records). Its shared onboarding sender only delivers to the Resend account owner.
> So in this no-domain setup Resend is useless, `RESEND_API_KEY` stays **blank**, and it is an
> optional-later upgrade only (see Optional later).

## Step 5 — Vercel account (free), deploy, and environment variables

**Account — Hamza approves in the browser:**

1. Go to **vercel.com** → **Sign Up** → choose **continue with email** (again, no GitHub needed).
2. Enter **forgefitness1226@gmail.com**; **Hamza approves** the verification link/code that arrives in
   Gmail, and creates/types any password himself. Save it in his password manager.
3. Plan: **Hobby (free)**. Skip card / Pro upsells. If asked for a team/scope name, something like
   `forge-fitness` is fine.
4. Turn on two-factor authentication in account settings if offered.

> ⚠️ **Hobby terms, honestly:** Vercel's Hobby plan is free, but it is generally intended for
> **personal / non-commercial use**. FORGE FITNESS is a business, so **check Vercel's current
> Hobby terms before relying on it** — a business may eventually need **Vercel Pro**, and that
> should be a known, budgeted possibility, not a surprise. No price is quoted here because
> prices change; Vercel's current pricing page is the source.

**Deploy the code (simplest path — Vercel CLI, from this project folder):**

5. In a terminal in the project folder, run `npx vercel login` and sign in with
   forgefitness1226@gmail.com (Hamza approves the email link). Then run `npx vercel` and answer:
   - Set up and deploy? **Yes**
   - Which scope? Hamza's account
   - Link to existing project? **No**
   - **Project name:** the subdomain chosen in Step 0, e.g. `forge-fitness`. **This name becomes
     `https://forge-fitness.vercel.app`.** If Vercel says the name/address is taken, use the next
     fallback name — don't accept a random-looking address members can't remember.
   - Directory: `./` (this folder). Framework should auto-detect **Next.js**; don't change build
     commands unless a build error tells you to.
6. The first deploy may load with missing-data errors — normal, the keys aren't in yet. Note the
   **actual** `*.vercel.app` address Vercel gives you.

**Environment variables:**

7. In the browser: **vercel.com → the project → Settings → Environment Variables**. Add each
   variable below, environment **Production** (add Preview only if you understand preview deploys
   would touch the same database — safer not to). Paste secrets directly from their source
   screens; never route them through chat.

   | Variable | Value / where it comes from |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Settings → API |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Settings → API (anon/publishable) |
   | `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Settings → API (service_role) ⚠️ secret |
   | `NEXT_PUBLIC_SITE_URL` | The **actual** Vercel address, no trailing slash, e.g. `https://forge-fitness.vercel.app` |
   | `CRON_SECRET` | You invent it — Step 6 |
   | `SMTP_HOST` | `smtp.gmail.com` |
   | `SMTP_PORT` | `465` |
   | `SMTP_USER` | `forgefitness1226@gmail.com` |
   | `SMTP_PASS` | The 16-character Google App Password (Step 4) ⚠️ secret |
   | `EMAIL_FROM` | Optional — leave blank (defaults to `FORGE FITNESS <forgefitness1226@gmail.com>`) |
   | `ADMIN_REPORT_EMAIL` | `forgefitness1226@gmail.com` |
   | `GOOGLE_SERVICE_ACCOUNT_EMAIL` | Optional Sheets — Step 7, or leave blank for now |
   | `GOOGLE_PRIVATE_KEY` | Optional Sheets — one line, `\n` kept ⚠️ secret |
   | `GOOGLE_SHEET_ID` | Optional Sheets — from the Sheet URL |
   | `RESEND_API_KEY` | **Leave blank** — optional later, needs a verified domain |
   | `PAYMENT_GATEWAY_WEBHOOK_SECRET` | Leave blank — no gateway yet |

8. **Redeploy to production** so the keys take effect: `npx vercel --prod` in the project folder
   (or Vercel → Deployments → ⋯ → Redeploy). **Changing an env var later always requires a redeploy.**
9. Open the real address: homepage loads, **`/login`** accepts Hamza's admin email/password, and
   **`/admin`** shows the dashboard. That address is the launch address — no DNS, no waiting for
   propagation, HTTPS is automatic on `*.vercel.app`.
10. In Supabase **Authentication → URL Configuration**, set the Site URL (and any redirect URLs)
    to the actual `https://…vercel.app` address.

**Future code updates** are the same one command from the project folder: `npx vercel --prod`.

## Step 6 — Cron secret and the single daily job

1. Generate a long random string in the password manager (32+ characters). This is `CRON_SECRET`.
2. Add it in Vercel env vars (Step 5) and redeploy. Vercel automatically sends it as
   `Authorization: Bearer <CRON_SECRET>` when it calls the cron endpoints, and the app rejects
   calls without it — so random people can't trigger your reports and reminder emails.
3. Never put the cron secret in a URL you share; rotate it (change in Vercel + redeploy) if it leaks.

**Schedule (UTC in `vercel.json`; PKT is UTC+5, no daylight saving):**

- **One daily job: 16:00 UTC = 9:00 PM PKT** (`/api/cron/daily`) — 2-day expiry reminders +
  Hamza's daily report.
- **On the 1st of the month (Asia/Karachi), that same daily run also sends the previous month's
  summary** with profit/loss. There is deliberately **no separate scheduled monthly cron** — one
  daily job is what free plans handle best. `/api/cron/monthly` exists only as a manual/extra
  trigger (cron secret required), e.g. to re-send a month.

Business date logic is Asia/Karachi, so don't "fix" the UTC hour without converting.

> ⚠️ **Free-tier cron, honestly:** Vercel Hobby cron **may be limited to daily jobs** (and a small
> number of jobs), and run timing **may be approximate** — within a window, not at the exact
> minute. Limits change, so **verify Vercel's current plan limits**, and after deploying check
> **Project → Settings → Cron Jobs** to confirm the daily job from `vercel.json` was accepted.
> Because the monthly summary rides on the 1st-of-month daily run, a missed/failed run that day
> means no monthly email — **check profit/loss manually in `/admin/reports`** on the 1st (a phone
> reminder is cheap insurance) rather than assuming the email ran.

## Step 7 — Google Sheet + service account (optional, recommended)

**The system works fully without this.** Members and payments save in Supabase; Sheet syncs are
**logged as skipped** until these keys exist. Do it when you want the familiar spreadsheet copy —
launch day or later. Supabase stays the real database either way.

1. In Google Sheets (Hamza's account), create e.g. `FORGE FITNESS — Members`. Create two tabs named
   exactly **`Members`** and **`Payments`** (capital first letter, no extra spaces).
2. Copy the Sheet ID from the URL: `docs.google.com/spreadsheets/d/<THIS-LONG-ID>/edit` → `GOOGLE_SHEET_ID`.
3. Go to **console.cloud.google.com** with the same account. Create a project, e.g. `forge-fitness`.
4. **APIs & Services → Library** → search **Google Sheets API** → **Enable**.
5. **IAM & Admin → Service Accounts → Create service account**, e.g. `forge-sheets`. You generally
   do **not** need to grant it project roles — access comes from sharing the Sheet. Skip optional roles.
6. Open the service account → **Keys → Add key → Create new key → JSON**. A JSON file downloads.
   ⚠️ This file is a password. Store it safely, not in Downloads forever.
7. From the JSON: `client_email` → `GOOGLE_SERVICE_ACCOUNT_EMAIL`; `private_key` → `GOOGLE_PRIVATE_KEY`.
   Keep the private key on **one line in quotes with the `\n` sequences kept as `\n`** — the app
   converts them back to newlines. Pasting real line breaks into Vercel is the #1 cause of "Sheets sync failed."
8. **Share the Sheet:** Google Sheet → Share → paste the service account email
   (`...@....iam.gserviceaccount.com`) → role **Editor** → send. Without this the app gets
   "permission denied" no matter how correct the key is.
9. Add the three variables in Vercel, redeploy, then record a test payment and watch the Sheet.
   Note: don't assume older rows backfill automatically unless a re-sync is run.
10. Never share the Sheet as "anyone with the link" — it holds member names, phone numbers, payments.

## Step 8 — Payments: what is and isn't live

Recorded manually by Hamza: **cash, bank transfer, Easypaisa, JazzCash, card** (physical POS).
Prices: admission PKR 3,000; monthly 7,000; 3 months 20,000; 6 months 40,000; yearly 84,000;
personal training 15,000.

There is **no live online gateway**. `/api/webhooks/payment-gateway` returns **501** on purpose: it is
the documented extension point for Safepay or PayFast. Adding one later means a merchant account in
the gym's name (expect CNIC/business/bank documentation and their approval), merchant credentials,
checkout integration, webhook signature verification using `PAYMENT_GATEWAY_WEBHOOK_SECRET`,
refund/failed-payment handling, and end-to-end tests with small real amounts. Until then, do not
advertise "pay online," and reconcile Easypaisa/JazzCash/bank entries against the actual accounts
daily — the app only knows what Hamza types in.

---

## Free-tier realities (read before launch)

No invented numbers here — limits change, so **verify the current plan pages/terms** for both
providers. The things that actually bite a single gym:

- **Vercel Hobby is generally personal/non-commercial.** A running business may eventually need
  Pro. Check the current terms; budget for the possibility rather than being surprised.
- **Vercel Hobby cron** may be daily-only, few in number, and approximate in timing (Step 6).
- **Supabase free projects may pause after a period of inactivity.** If nobody opens the system
  for a while, the database can be paused and the site will error until Hamza restores the project
  in the Supabase dashboard. Daily gym use normally keeps it awake — holidays are the risk.
- **Supabase free backups are limited.** Know exactly what the plan includes and take your own
  CSV exports (Backups, below). Free tier is not a backup strategy.
- **Gmail** caps sending at roughly 500 recipients/day, can spam-flag bulk-looking mail, and shows
  Hamza's Gmail as the sender (Step 4).
- **The address is Vercel's, not yours.** `forge-fitness.vercel.app` (or similar) is free and
  works, but you don't own it, it looks less "official" on a banner, and moving to your own
  domain later means telling members a new address. Accepted trade-off for now.

## Testing checklist (before real members)

Use fake members with **Hamza's own** email/phone. Delete or clearly mark test data afterwards.

- [ ] Homepage loads at the actual `*.vercel.app` address on phone and computer; pricing, DHA Phase 3 location, +92 309 9486187, and 10 AM – 11 PM are correct.
- [ ] Join form submit → member appears as **pending** in `/admin/members`; no login was created.
- [ ] `/login` with Hamza's admin email/password works; a wrong password fails safely; a logged-out visitor opening `/admin` is sent to `/login`.
- [ ] Approve the test member, record admission + monthly payment (try cash, then a renewal by Easypaisa) → start/end dates are right in Asia/Karachi time.
- [ ] Hamza can add rent/salaries/electricity expenses and see profit/loss in `/admin/expenses` and `/admin/reports`.
- [ ] Expiry reminder: create a test member ending in 2 days, trigger the daily cron manually
      (developer: call the cron endpoint with `Authorization: Bearer <CRON_SECRET>`), confirm the
      reminder arrives **from forgefitness1226@gmail.com** (check spam) and the daily report reaches
      Hamza. Confirm the same call **without** the secret is rejected.
- [ ] Monthly summary: confirm Vercel → Settings → Cron Jobs shows the single daily job
      (16:00 UTC); the monthly summary is sent by that run on the 1st. Test it now by calling the
      manual `/api/cron/monthly` endpoint with the cron secret and match totals to `/admin/reports`.
- [ ] If Sheets is configured: `Members` and `Payments` tabs updated. If not: sync shows as skipped
      in the logs, and nothing else is broken. (Sheet shared with the service account? `GOOGLE_PRIVATE_KEY` `\n` intact?)
- [ ] Vercel Logs and Supabase Logs checked after tests — no repeating errors, no secrets printed.

## Backups

- **Supabase:** check what the free plan actually includes — don't assume automatic backups or
  point-in-time recovery. Know how to restore/unpause the project before you need to.
- **Your own exports:** monthly (and before any big change), export members, payments, and expenses
  as CSV from Supabase Table Editor / SQL, and keep copies in two places (e.g. Hamza's Google Drive +
  an external drive). The Google Sheet, if configured, is a handy copy of members/payments but
  **not** a full backup (no expenses, no logins, no settings).
- **Code:** keep a safe copy of this project folder (there is no GitHub in the simplest path — the
  folder *is* the code). **Keys:** password manager only.
- Test once that a CSV export opens and contains what you expect. An untested backup is a hope.

## Security warnings

- ⚠️ **Never share `SUPABASE_SERVICE_ROLE_KEY`.** It bypasses Row Level Security: full read/write of
  every member, payment, and expense. Same for **`SMTP_PASS`** (the Gmail app password — it can send
  mail as Hamza), `GOOGLE_PRIVATE_KEY`, `CRON_SECRET`, the service-account JSON, and the database password.
- Never paste secrets in chat, WhatsApp, email, screenshots, GitHub, or this documentation. If one
  leaks, rotate it at the provider, update Vercel, and redeploy — in that order, same day. For the
  Gmail app password: delete it on the App passwords page and create a new one.
- Hamza owns every account (forgefitness1226@gmail.com); anyone helping gets invited/revocable access,
  never his passwords. **Never share the single admin password** — if someone else needs access
  later, they get their own reception login.
- 2-Step Verification / 2FA on Google, Supabase, and Vercel. Unique passwords everywhere.
- Member data (names, phone numbers, emails, payments) is private: Sheet sharing to named people
  only, no member lists in group chats or public links.
- Keep dependencies updated (ask a developer for a quarterly update + `npm run build` + re-test).

## Costs

**Current setup: free tiers + no domain.** Vercel Hobby, Supabase free, Gmail SMTP, optional
Google Sheets — no card needed, nothing to renew. No prices are quoted anywhere in this guide on
purpose: plans and exchange rates change, and invented numbers would mislead you. **Check each
provider's current pricing page** before committing to anything paid, and note USD billing means
the PKR amount moves with the exchange rate and your bank's fees/taxes on international payments
(Pakistani cards often need international/online transactions switched on in the bank app first).

Possible **later** cost categories only:

| Category | What would trigger it |
|---|---|
| Vercel Pro | Hobby's personal/non-commercial terms, cron limits/precision, bandwidth, support |
| Paid Supabase plan | No inactivity pausing, real backups, database size, support |
| Custom domain | Wanting your own address + domain email; annual renewal, optional privacy |
| Transactional email (e.g. Resend) | Only after a domain exists; email volume beyond Gmail's limits |
| Google Sheets / Cloud | Sheets API use at gym scale is typically within quotas — verify current quotas |
| Payment gateway (only if added) | Merchant setup, per-transaction percentage + fixed fees, settlement terms — get Safepay/PayFast's current written rates |
| People | Developer time for gateway work, updates, and fixes |

The paid-tier triggers to watch first are **Vercel's commercial-use terms / cron limits** and
**Supabase pausing / backups**.

## Optional later (none of this is needed to launch)

- **Custom domain.** Buy a domain in Hamza's / the gym's name (check the *renewal* price, turn on
  auto-renew + registrar 2FA; buy only the domain — no registrar hosting/SSL add-ons, Vercel does
  both). Then Vercel → Project → Settings → Domains → add the root and `www`, create **exactly the
  DNS records Vercel shows at that moment** (typically an A record for `@` and a CNAME for `www`),
  wait for propagation, update `NEXT_PUBLIC_SITE_URL`, redeploy, and update Supabase Auth URLs.
  Admin stays at `/admin` — a separate admin subdomain adds no real security. Only with a domain
  does domain email become possible.
- **Resend email.** Only after a domain is bought: add the domain in Resend, create the SPF/DKIM
  (and any other) DNS records it shows, wait for **Verified**, set `RESEND_API_KEY` and a domain
  `EMAIL_FROM` in Vercel, redeploy, and test. Until a domain is verified, Resend cannot send to
  members at all — its shared sender only reaches the account owner. Gmail SMTP remains the
  working path meanwhile.
- **Reception logins.** The roles and RLS are already in the code. When Hamza wants staff access:
  create each person in Supabase **Authentication → Users** (own email, own password), assign the
  `reception` role per `supabase/README.md` (never `admin` "just for now"), verify they cannot open
  expenses/profit-loss/settings even by direct URL, and disable the account the day someone leaves.
- **GitHub.** A private repo in Hamza's name for code history and push-to-deploy. Confirm
  `.env.local` is git-ignored and no real key is ever pushed; only `.env.example` belongs there.
- **Online payments.** Safepay/PayFast merchant account and the 501 webhook work in Step 8.

## If something breaks

1. Vercel → Project → **Logs** (app and cron errors) and **Deployments** (did the latest deploy succeed?).
2. Supabase dashboard — **is the project paused?** Restore it first. Then Logs and Table Editor
   (is the data there? then it's display/email/Sheets, not data loss).
3. Emails missing → check spam, then Gmail: is 2-Step Verification still on, does the
   `FORGE FITNESS` app password still exist, was the daily sending cap hit? Check Vercel Logs for
   the SMTP error before touching code.
4. Report didn't arrive at 9 PM → Hobby cron timing may be approximate or a run may have been
   missed (Step 6); the monthly summary rides on the 1st-of-month daily run. Check
   `/admin/reports` — the data is there regardless of email.
5. Sheet stale → sharing, `\n` in the private key, tab names `Members`/`Payments`.
