# System Design — FORGE FITNESS

Live: https://forge-fitness-omega-one.vercel.app · Next.js 16 (App Router) +
Supabase Postgres/Auth/RLS + Vercel (functions in Singapore, `sin1`) +
Google Gemini (`gemini-3.5-flash-lite`) + Gmail SMTP.

## 1. User stories with acceptance criteria

### US-1 Join the gym online
As a visitor, I want to submit a join form so my membership request reaches
the gym without visiting first.
- Form validates name/phone/email/plan/start date server-side (zod in
  `src/app/api/join/route.ts`); honeypot + per-IP rate limit (5/hour).
- Creates a **pending** member with roll number (FF0001 format), optional
  personal-training add-on (+PKR 15,000) included in the total due shown.
- Portal login auto-created; welcome email sent with roll number, temporary
  password and portal link. No private data returned to the browser.
- If the database is unavailable, an honest error + WhatsApp fallback is shown.

### US-2 Member portal login
As a member, I want to sign in with my roll number so I can see my
membership without remembering which email I used.
- `/portal/login` accepts FF0001 / FF-0001 / any case; generic error message
  (does not reveal whether the roll number exists).
- First login forces a password change (`must_change_password`); change
  verifies the current password.
- Dashboard shows plan/status/expiry countdown, admission/PT status, payment
  history, attendance streak/calendar, badges, announcements, renewal via
  WhatsApp. The roll number is not displayed inside the signed-in portal.
- A member can only ever see their own data (server guard `requireMember()`
  in `src/lib/portal.ts` + RLS own-row policies).

### US-3 QR attendance
As a member, I want to scan the entrance QR so my visit, streak and badges
update automatically.
- Permanent lifetime QR token (HMAC of `CRON_SECRET`); print once.
- `/checkin` marks an active/expiring member once per day (idempotent —
  "Already checked in today"); pending/expired/cancelled get clear messages,
  expired members get a WhatsApp renewal link.
- Admin attendance page shows today's check-ins, manual mark-present
  (search by name/phone/email/roll) and per-member history.
- Check-ins feed streaks, 13 badges and the public leaderboard
  (first name + last initial only, ~5-minute freshness).

### US-4 AI Coach plan
As a member, I want a personal workout + nutrition plan so I can train with
structure without paying for personal training.
- Form: goal, experience, days/week (2–6), session length, equipment,
  limitations, weight/height/age/sex, diet preference — zod-validated.
- Daily limit 5 plans/member with a friendly message when reached.
- Context includes plan, PT flag, attendance streak/visits and previous plan
  summary; output is zod-verified structured JSON rendered as schedule
  tables + nutrition cards (Pakistani, budget-aware meals), with safety
  notes and a not-medical-advice disclaimer.
- Plan saved to `ai_plans`; history listed; "fits me / not quite" feedback
  stored. Invalid AI output retries once, then shows a friendly error.

### US-5 AI Form Check
As a member, I want feedback on my exercise form from a photo so I can fix
mistakes and avoid injury.
- Exercise select (main lifts + other); photo compressed in-browser to
  ≤1280px JPEG; server validates mime (jpeg/png/webp) and size (~4MB cap);
  non-image files rejected with a clear message and no AI call.
- Result: score 1–10, confidence, what's good, corrections with coaching
  cues, safety warnings; unclear/no-person photos return low confidence with
  retake advice instead of invented analysis.
- Daily limit 10/member. Result saved to `ai_form_checks` with
  "accurate / not accurate" feedback. **Photo is never stored.**

### US-6 AI Retention (admin)
As the owner, I want to know which members may quit so I can follow up
before they lapse.
- Admin-only page; signals computed server-side (days since check-in,
  visits last vs previous 30 days, streak, days to expiry, status, plan, PT).
- AI returns summary + at-risk members with risk level, reasons, suggested
  action and drafted WhatsApp message; member IDs validated against the
  real list; wa.me links built from database phone numbers.
- Runs saved to `ai_retention_runs`; last run shown; limit 10 runs/day.
  UI states AI is a suggestion — the owner decides and sends messages manually.

### US-7 Expiry reminder + daily report
As a member, I want an email 2 days before my membership ends so I renew on
time. As the owner, I want a daily report and monthly profit/loss.
- Vercel Cron `/api/cron/daily` runs in the 21:00 PKT hour (16:00 UTC);
  active members expiring in exactly 2 days are emailed once
  (`reminder_logs` unique per member+expiry); pending members get none.
- Owner receives the daily report; on the 1st (Asia/Karachi) also the
  previous month's profit/loss. Sends/failures logged in `integration_logs`.

### US-8 Admin records a payment
As the admin, I want to record a fee so the member's status and expiry
update correctly.
- Recording a payment saves a payment row, flips pending → active, marks
  admission paid if ticked, and extends expiry from
  `max(today, current expiry)` by plan length (early renewal loses no days).
- Amount defaults to plan (+ admission if unpaid, + PT for pending PT
  members) and is editable; duplicate-payment guard (60s) and disabled
  submit while saving.
- Cash/bank/Easypaisa/JazzCash/card are recorded manually — the system never
  claims to detect payments automatically. Expiring (≤7 days)/expired are
  calculated states (`memberState` in `src/lib/dates.ts`), not stored.

## 2. Architecture

```mermaid
flowchart LR
  subgraph Browser["Browser (phone/laptop)"]
    PUB[Public site + join form]
    POR[Member portal]
    ADM[Admin]
  end
  subgraph Vercel["Vercel — Next.js server (sin1)"]
    SA[Server actions<br/>portal / admin / checkin / AI]
    API[API routes<br/>join, leaderboard, cron, export]
    LIB[src/lib: auth, data, dates,<br/>attendance, badges, email]
    AI[src/lib/ai.ts + prompts.ts<br/>+ ai-features.ts schemas]
  end
  DB[(Supabase Postgres<br/>Auth + RLS)]
  GEM[Gemini API<br/>gemini-3.5-flash-lite]
  SMTP[Gmail SMTP]
  PUB & POR & ADM -->|HTTPS| SA & API
  SA & API --> LIB --> DB
  SA --> AI --> GEM
  LIB --> SMTP
```

Design rules: browser never calls Gemini or the service-role database
client; secrets only in env vars; all AI output zod-verified before storage
or display; graceful degradation (missing AI key/email/Sheets shows friendly
messages, core gym system keeps working).

## 3. Database schema (Supabase Postgres)

Migrations in `supabase/migrations/` (run in filename order):
`000001` initial, `000002` RLS, `000003` seed plans/settings,
`000004` member portal, `000005` attendance, `000006` roll format,
`000007` personal training, `000008` AI features.

| Table | Key fields | Relationships / notes |
|---|---|---|
| `profiles` | id (FK auth.users), email, full_name, role (`admin`/`reception`) | Staff logins; unique lower(email) |
| `plans` | slug (PK), name, price_pkr, duration, is_active, sort_order | Admission 3000, Monthly 7000, 3mo 20000, 6mo 40000, Yearly 84000, PT 15000 |
| `settings` | key (PK), value (jsonb) | Gym name/address/phone/admin email/timings/timezone/reminder days |
| `members` | id, full_name, phone, email, plan_slug, status, start/expiry dates, admission_paid, roll_number, auth_user_id, must_change_password, personal_training | Roll sequence never reused |
| `payments` | id, member_id (FK), amount_pkr, method, plan_slug, paid_at | Cash/bank/Easypaisa/JazzCash/card, recorded manually |
| `expenses` | id, category (`rent`/`salaries`/`electricity`/`other`), amount, date | Monthly profit/loss |
| `announcements` | id, title, body, is_active | Shown in member portal |
| `attendance` | id, member_id (FK), attendance_date, source (`qr`/`manual`) | Unique member+date |
| `reminder_logs` | id, member_id, expiry, type | Unique — reminder sent once |
| `report_logs` | id, report_type, period_key | Daily/monthly report audit |
| `integration_logs` | id, system, action, status, error | Email/Sheets/AI/portal audit |
| `ai_plans` | id, member_id (FK cascade), inputs (jsonb), plan (jsonb), model, feedback (`fits`/`not_quite`), created_at | AI Coach history |
| `ai_form_checks` | id, member_id (FK cascade), exercise, result (jsonb), model, feedback (`accurate`/`not_accurate`), created_at | Photo not stored |
| `ai_retention_runs` | id, result (jsonb), model, created_by (FK profiles, set null), created_at | Admin-only |

RLS summary: anon reads active plans only; members select own
member/payments/attendance/AI rows + active announcements; reception
(later) limited member/payment access, no expenses/settings/deletes; admin
full access; service role server-only bypass.

## 4. API & server-action design

Pages are server components; mutations are server actions; a few route
handlers serve public/cron needs. Every protected entry checks auth
server-side (`requireMember()` / `requireStaff(role)` / cron secret).

| Method / type | Route / action | Purpose | Auth |
|---|---|---|---|
| GET | `/` | Public homepage (3D journey, plans, exercises, leaderboard, join) | Public |
| POST | `/api/join` | Validate + create pending member, portal setup, welcome email | Public (honeypot, rate limit) |
| GET | `/api/leaderboard` | Public-safe aggregates (first name + initial), cached ~5 min | Public |
| GET | `/exercises` | Exercise library + nutrition calculator | Public |
| GET/POST | `/login` | Staff sign-in | Public page, staff credentials |
| GET | `/admin`, `/admin/members`, `/admin/members/[id]` | Dashboard, member CRUD/detail | Staff (delete admin-only) |
| Action | `createMember`, `updateMember`, `deleteMember`, `recordPayment` | Member/payment management | Staff/admin |
| Action | `setPortalPassword`, `resendPortalWelcome` | Member portal login management | Admin |
| GET | `/admin/attendance` + `markPresent` | QR poster, today list, manual check-in | Staff |
| GET | `/admin/expenses`, `/admin/reports`, `/admin/settings`, `/admin/announcements` | P/L, reports, settings, announcements | Admin (reports staff) |
| GET | `/admin/retention` + `runRetentionAnalysis` | AI churn analysis | Admin |
| GET | `/portal/login` + `signInPortal` | Roll-number sign-in | Public page, member credentials |
| GET | `/portal` | Member dashboard | Member |
| GET | `/portal/change-password` + `changeMemberPassword` | Forced/voluntary password change | Member |
| GET | `/portal/coach` + `generateCoachPlan`, `coachPlanFeedback` | AI Coach | Member |
| GET | `/portal/form-check` + `analyseForm`, `formCheckFeedback` | AI Form Check | Member |
| GET/POST | `/checkin` + `checkInSignedIn`, `signInAndCheckIn` | QR attendance | Member (token + login) |
| GET | `/api/cron/daily`, `/api/cron/monthly` | Reminders, daily/monthly reports | `CRON_SECRET` bearer |
| GET | `/api/export/[kind]` | CSV exports | Admin |
| POST | `/api/webhooks/payment-gateway` | Future gateway extension point (HTTP 501) | Not live |

## 5. AI pipeline (all three features)

```mermaid
flowchart LR
  A[1 Input<br/>form / photo / signals] --> B[2 Validate<br/>auth, zod, file type/size,<br/>daily limit]
  B --> C[3 Prepare<br/>attendance history,<br/>previous plan, signals]
  C --> D[4 AI model<br/>Gemini JSON mode<br/>src/lib/ai.ts]
  D --> E[5 Verify<br/>zod schema,<br/>one stricter retry]
  E --> F[6 Store<br/>result + model +<br/>timestamp]
  F --> G[7 Present<br/>designed UI +<br/>feedback buttons]
  G -.feedback.-> F
```

Failure handling: missing `AI_API_KEY` → friendly "being set up" message;
provider timeout (45s)/rate-limit/error → friendly retry message, no raw
errors or secrets leaked; invalid JSON after retry → friendly error, nothing
stored as a result. Privacy: phone/email/roll never sent to the provider;
form-check photo discarded after analysis.

## 6. Wireframes / screens

[TO COMPLETE: add screenshots of the live screens — homepage, join form,
portal dashboard, AI Coach, AI Form Check, admin dashboard, AI Retention —
for the report/slides. The live app itself is the wireframe evidence.]
