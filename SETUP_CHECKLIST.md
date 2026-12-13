# FORGE FITNESS — Setup Checklist (what Hamza must do/provide)

Only what is needed **now**, under the confirmed decisions: **free Vercel subdomain (no custom
domain, no DNS), free Supabase + Vercel accounts, one admin login (Hamza only — no reception
logins), email from Hamza's Gmail.** Nothing has been created or deployed yet. Hamza has approved
creating the free Supabase and Vercel accounts with **forgefitness1226@gmail.com**, with **him approving
the sign-ups in the browser**. No card is needed. Tick items off as they are genuinely done — not
as they are planned. Full click-by-click: [DEPLOYMENT.md](DEPLOYMENT.md).

Gym facts already settled (no action unless they change): FORGE FITNESS, DHA Phase 3, Lahore,
Pakistan · Phone/WhatsApp +92 309 9486187 · Admin report email forgefitness1226@gmail.com ·
10 AM – 11 PM · PKR admission 3,000 / monthly 7,000 / 3 months 20,000 / 6 months 40,000 /
yearly 84,000 / personal training 15,000 · Payments: cash, bank, Easypaisa, JazzCash, card
(manual recording, no live online gateway) · Expenses: rent, salaries, electricity.

**Not needed now, at all:** a domain name, a registrar, DNS records, a payment card, a GitHub
account, a Resend account, staff names/emails, or a merchant account.

---

## 1. Approve the two free account sign-ups (in the browser, with Hamza present)

- [ ] **Supabase** — sign up at supabase.com with **forgefitness1226@gmail.com** (email, not GitHub);
      Hamza creates/types the account password himself and approves the verification email;
      organization e.g. `FORGE FITNESS` on the **Free** plan; card/upsell screens skipped
- [ ] Supabase project created (`forge-fitness`, region closest to Pakistan on the free plan);
      **database password** created by Hamza and saved in his password manager
- [ ] **Vercel** — sign up at vercel.com with **forgefitness1226@gmail.com** (email, not GitHub);
      Hamza approves the verification link/code and creates/types any password himself;
      **Hobby (free)** plan; card/Pro upsells skipped
- [ ] Hamza understands the free-tier caveats before launch: Vercel Hobby is generally
      personal/non-commercial (a business may eventually need Pro — check current terms, no price
      assumed here), Hobby cron may be daily-only with approximate timing, and a Supabase free
      project may pause after inactivity with limited backups. Verify current plan limits.
- [ ] 2FA / 2-Step Verification on for Google, Supabase, and Vercel where offered

Passwords and verification codes are typed/approved by Hamza in the browser — never sent in chat.

## 2. Choose the free Vercel subdomain name

- [ ] First choice picked — e.g. `forge-fitness` → **https://forge-fitness.vercel.app**
- [ ] 2 fallbacks picked in case it is taken (e.g. `forge-fitness-lahore`, `forgefitness-dha`) —
      short, easy to say on a phone call; the Vercel project name becomes the subdomain
- [ ] Noted: Hamza signs in at **`/login`**, dashboard at **`/admin`**; `NEXT_PUBLIC_SITE_URL` in
      Vercel must be the **actual** address that was available, then redeploy

## 3. Create and remember the single admin login

- [ ] SQL from `supabase/migrations/` run in filename order, per `supabase/README.md`;
      Row Level Security confirmed **enabled**; public sign-ups switched off
- [ ] Admin user created in Supabase **Authentication → Users → Add user**:
      **forgefitness1226@gmail.com**, Auto Confirm ticked
- [ ] **Admin password created and typed by Hamza himself** — strong, unique, different from the
      Gmail/Supabase/Vercel passwords, stored in his password manager, **never shared** in chat,
      WhatsApp, or email with anyone. This is the daily `/login` password; remembering where it is
      stored is Hamza's job.
- [ ] `admin` role assigned via the SQL in `supabase/README.md` (a login alone is not an admin)
- [ ] No other logins. Reception roles exist in the code/RLS for later; nothing to set up now,
      and the admin password is never shared as a substitute for a staff login.

## 4. Gmail 2-Step Verification + app password (email)

No domain means no domain email. Reminders and reports send from Hamza's Gmail over SMTP.

- [ ] **2-Step Verification enabled** on forgefitness1226@gmail.com
      (myaccount.google.com → Security → 2-Step Verification) — app passwords don't exist without it
- [ ] **App password created**: Google Account → Security → **App passwords** → name it
      **`FORGE FITNESS`** → Create → the 16-character code is shown once
- [ ] That code pasted **only** into Vercel as `SMTP_PASS` (and Hamza's password manager if he
      wants a copy) — **never chat, WhatsApp, GitHub, email, or a screenshot**
- [ ] Vercel email values confirmed: `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`,
      `SMTP_USER=forgefitness1226@gmail.com`, `ADMIN_REPORT_EMAIL=forgefitness1226@gmail.com`,
      `EMAIL_FROM` blank (defaults to `FORGE FITNESS <forgefitness1226@gmail.com>`),
      `RESEND_API_KEY` **blank** (Resend cannot send to members without a bought + verified
      domain; its shared sender only reaches the account owner)
- [ ] Hamza accepts the Gmail limits: roughly **500 recipients/day**, possible spam flagging,
      **From shows forgefitness1226@gmail.com** and replies land in his inbox, not for marketing

## 5. Keys into Vercel and first deploy (done together; Hamza supplies/approves)

- [ ] `CRON_SECRET` ⚠️ generated (32+ random characters) in Hamza's password manager
- [ ] Env vars entered in Vercel → Project → Settings → Environment Variables (Production), per
      `.env.example`: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
      `SUPABASE_SERVICE_ROLE_KEY` ⚠️, `NEXT_PUBLIC_SITE_URL` (actual subdomain), `CRON_SECRET` ⚠️,
      `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` ⚠️, `EMAIL_FROM` (optional/blank),
      `ADMIN_REPORT_EMAIL` — plus the three Google variables only if §6 is done;
      `RESEND_API_KEY` and `PAYMENT_GATEWAY_WEBHOOK_SECRET` left blank
- [ ] Deployed to production (simplest path: `npx vercel --prod` from the project folder, signed
      in to Hamza's Vercel account with his approval — no GitHub needed)
- [ ] Cron checked in Vercel → Settings → Cron Jobs: the single daily job, **16:00 UTC =
      9:00 PM PKT** (timing may be approximate on Hobby). On the 1st, that same run also sends the
      monthly profit/loss — there is no separate monthly cron, so Hamza sets a 1st-of-month phone
      reminder to glance at `/admin/reports` in case a run or email was missed.
- [ ] Supabase **Authentication → URL Configuration** Site URL set to the actual `*.vercel.app` address
- [ ] Testing checklist in DEPLOYMENT.md passed with fake members (Hamza's own email/phone),
      including a test 2-day reminder and daily report received from his Gmail (spam checked)

## 6. Optional: Google Sheet + service account (recommended, not required)

The system works without this — Supabase is the database and Sheet syncs are logged as skipped.
Do it at launch or later; see DEPLOYMENT.md Step 7.

- [ ] Google Sheet created in Hamza's account, tabs named exactly `Members` and `Payments`;
      `GOOGLE_SHEET_ID` noted; Sheet **not** "anyone with the link"
- [ ] Google Cloud project created; **Google Sheets API** enabled
- [ ] Service account created; JSON key downloaded and stored safely ⚠️
- [ ] `GOOGLE_SERVICE_ACCOUNT_EMAIL` and `GOOGLE_PRIVATE_KEY` ⚠️ (one line, `\n` kept) entered in Vercel
- [ ] Sheet shared with the service account email as **Editor**; redeployed; test payment seen in the Sheet

## 7. Existing member list, if any

- [ ] Hamza confirms whether existing members need importing, or the system starts clean
- [ ] If importing: a clean spreadsheet provided **privately** (name, phone, email if any, package,
      start/end dates, amount paid, admission paid?) — and agreement on who cleans duplicates /
      missing dates before import. No member list in public links or group chats.
- [ ] After import/entry: spot-check a few members' expiry dates against reality, and take the
      first CSV export (members, payments, expenses) stored in two places

---

## Optional later (one line each — nothing to do now)

Custom domain + DNS · Resend (only with a bought, verified domain) · reception logins (roles/RLS
already in the code) · GitHub private repo · Safepay/PayFast online payments (the webhook is a
documented 501 today) · paid Vercel/Supabase plans if free-tier terms, cron, pausing, or backups
bite. Detail: DEPLOYMENT.md → Optional later. Current cost: **free tiers + no domain**; later
costs are categories only, no prices quoted — check current pricing pages.

---

## ⚠️ Never paste publicly (or in ordinary chat)

Treat every item below like the gym's bank password. They go **only** into Vercel's env-var screen,
the provider's own dashboard, or Hamza's password manager:

- `SUPABASE_SERVICE_ROLE_KEY` — bypasses all database security; full member/payment/expense data
- **`SMTP_PASS` — the 16-character Gmail App Password** (it can send mail as Hamza), and the
  Gmail password itself
- Supabase database password, the **admin login password**, and the Supabase/Vercel account passwords
- Verification / one-time codes from Google, Supabase, or Vercel
- `GOOGLE_PRIVATE_KEY` and the whole service-account **JSON file** (if §6 is done)
- `CRON_SECRET`, and later `RESEND_API_KEY` / `PAYMENT_GATEWAY_WEBHOOK_SECRET` / merchant credentials if they ever exist
- `.env.local` (the whole file), card numbers/CVV/OTP codes, CNIC copies beyond a provider's own KYC flow
- Member lists (names, phone numbers, emails, payments) in public links or group chats

Safe to share when needed: the `*.vercel.app` address, `NEXT_PUBLIC_SUPABASE_URL`,
`NEXT_PUBLIC_SUPABASE_ANON_KEY` (public by design, protected by RLS), the service account *email*,
error messages with keys removed, and screenshots **after** checking no key or member data is visible.

If a secret is pasted in the wrong place: don't just delete the message — **rotate/regenerate it at
the provider, update Vercel, and redeploy the same day.** For the Gmail app password, delete
`FORGE FITNESS` on the App passwords page and create a fresh one.
