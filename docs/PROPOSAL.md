# Project Proposal — FORGE FITNESS: AI-Powered Gym Management & Coaching System

**Student:** Hamza Khurram — 70177844, BS-RAI (A)
**Live application:** https://forge-fitness-omega-one.vercel.app
**Repository:** https://github.com/HamzaKhurram53/forge-fitness

> Note on evidence: this proposal describes a system that is already built and
> running for a real gym. Where the guide asks for user-interview evidence,
> placeholders are marked **[TO COMPLETE]** — those interviews must be done
> genuinely by Hamza with real members; they have not been invented here.

## 1. Title & one-line pitch

For **members and the owner of a small independent gym in Lahore** who lose
track of fees, attendance, expiry dates and personalised training guidance,
**FORGE FITNESS** is a full-stack web application that runs the whole gym —
joining, payments, QR attendance, reminders and reports — and uses AI to give
every member a personal workout + nutrition plan and form feedback, while
warning the owner which members are likely to quit. Unlike a manual register,
generic gym software or asking ChatGPT, it works from the gym's own live
member, payment and attendance data, stores every AI result with history and
feedback, and is built around local payment methods (cash, bank, Easypaisa,
JazzCash, card) and Pakistani food and budgets.

## 2. Problem statement

Small independent gyms in Pakistan typically run on a paper register, a
WhatsApp number and the owner's memory. Concretely, at FORGE FITNESS
(DHA Phase 3, Lahore; open 10 AM – 11 PM) before this system:

- **Fees and expiry were tracked manually.** With plans of PKR 7,000/month,
  20,000/3 months, 40,000/6 months, 84,000/year, admission PKR 3,000 and
  personal training PKR 15,000, missing a renewal date means lost revenue;
  members also forget their own expiry date.
- **Attendance was not recorded systematically**, so neither the owner nor the
  member could see consistency, streaks or who had stopped coming — the
  earliest warning sign that a member will not renew.
- **Members get generic advice.** A personal trainer costs PKR 15,000 extra;
  members without one train without a structured plan, eat without targets,
  and get no form feedback between trainer interactions.
- **The owner has no early-warning system.** A member who quietly stops
  attending is only noticed after the membership lapses.
- **Daily/monthly money picture** (collections vs rent, salaries,
  electricity) required manual calculation.

Frequency: fees, attendance and training decisions happen **daily/weekly** for
every member; expiry and profit/loss are monthly. Cost of the problem: lost
renewals, owner time, and members quitting because they see no progress or
guidance.

**Interview evidence:** [TO COMPLETE: interview at least 5 real users — gym
members and/or the owner — using the guide's Stage 1 questions (last time the
problem happened, frequency, cost, what they tried, what a tool must do).
Record 2–3 short genuine quotes here with permission. Do not fabricate.]

## 3. Target users

**Primary persona — gym member:** e.g. a 20–35-year-old student or young
professional in DHA Lahore, smartphone-first (Android/iPhone, mobile data),
comfortable with WhatsApp and Easypaisa/JazzCash, English/Urdu mix. Goals:
know my plan/expiry, check in quickly, follow a workout and diet plan that
fits local food and budget, see my streak/badges, get reminded before expiry.
Frustrations: forgetting expiry, no personal guidance without paying for a
trainer, generic internet plans with foreign foods.

**Secondary persona — gym owner/admin (Hamza):** runs reception and training;
needs one dashboard for members, payments, attendance, expenses,
profit/loss, announcements and retention follow-ups, plus an automatic daily
report. Only one admin login is used currently; a restricted reception role
exists in the architecture for later.

## 4. Existing solutions & gap

| Alternative | What it offers | Gap for this user |
|---|---|---|
| **Manual register + WhatsApp** (status quo) | Familiar, free | No automatic expiry reminders, no attendance history/streaks, no profit/loss, no personal plans, owner memory is the database |
| **Generic gym-management software / SaaS** | Member/payment CRUD, sometimes apps | Usually paid subscriptions priced for chains, card-payment assumptions, no Easypaisa/JazzCash/cash-first workflow, no AI coaching/form/retention built on the gym's own attendance data, not tailored to one small Lahore gym |
| **Asking ChatGPT / a general chatbot** | Instant generic workout/diet text | Knows nothing about the member's plan, attendance streak or previous plan; no stored history or feedback; foreign-food meal plans; cannot check the member in, remind them before expiry, or warn the owner about churn; photo form advice is disconnected from the gym |
| **Fitness apps (e.g. workout trackers)** | Exercise libraries, logging | Separate from membership/fees/attendance; member must maintain another account; owner sees nothing |

**Our gap:** one system where the operational data (membership, payments,
QR attendance) *feeds* the AI — plans adapt to attendance and previous
plans, form checks are saved per member, and retention risk is computed from
real check-in behaviour — with local payments, local food, and PKR pricing.

## 5. Main user flow

1. Visitor opens the public site (cinematic 3D homepage), sees plans/prices,
   exercises, nutrition calculator and leaderboard, and submits the join
   form (optional personal-training add-on).
2. System creates a **pending** member with a roll number (e.g. FF0001),
   auto-creates a member-portal login and emails the temporary password.
3. Member pays at reception (cash/bank/Easypaisa/JazzCash/card); admin
   records the payment — status flips to active and expiry is set/extended.
4. Member signs in to the portal by roll number, changes the temporary
   password, and sees plan, expiry countdown, payments, attendance streak,
   badges and announcements.
5. Each visit, the member scans the permanent entrance QR code to check in;
   streaks, badges and the public leaderboard update.
6. Member opens **AI Coach**, enters goal/level/days/equipment/limitations/
   body stats/diet, and receives a structured weekly workout + nutrition
   plan personalised with attendance history; plan is saved, history and
   feedback ("fits me / not quite") are kept.
7. Member opens **AI Form Check**, picks an exercise and uploads a photo;
   AI returns a form score, what's good, corrections with cues and safety
   warnings. The photo is analysed and discarded — never stored.
8. Owner uses admin daily: dashboard, members, payments, attendance,
   expenses/profit-loss, announcements; runs **AI Retention** to see
   at-risk members with reasons and a drafted WhatsApp message; the system
   emails members 2 days before expiry and sends the owner a daily report
   (and monthly profit/loss on the 1st).

## 6. AI component

Three AI features share one engineered pipeline (guide Stage 6):
**auth → zod input validation → per-user daily limit → prepare with stored
history/context → Groq call → zod output verification (one stricter retry
on invalid JSON) → store result + model + timestamp → designed UI with
feedback buttons.**

| | AI Coach | AI Form Check | AI Retention |
|---|---|---|---|
| Route | `/portal/coach` | `/portal/form-check` | `/admin/retention` |
| Technique | Structured text generation, history-aware | Vision + structured generation | Prediction/classification over computed signals + message drafting |
| Model/API | Groq `openai/gpt-oss-120b` (REST, JSON mode, temp 0.4) via `src/lib/ai.ts` | Same, multimodal inline image | Same |
| Input | Goal, experience, days/week, session length, equipment, limitations, weight/height/age/sex, diet preference + attendance streak/visits + previous plan summary | Exercise + photo (browser-compressed ≤1280px JPEG; server validates type/size) | Server-computed signals per member: days since check-in, visits last vs previous 30 days, streak, days to expiry, status, plan, PT flag |
| Output (zod-verified JSON) | Summary, weekly schedule (day/focus/exercises sets×reps/rest), nutrition (kcal, protein/carbs/fats, water, Pakistani meal ideas), progression + safety notes | Exercise detected, score 1–10, what's good, corrections with cues, safety warnings, confidence, disclaimer | Summary + at-risk list (risk level, reasons, suggested action, drafted WhatsApp message) |
| Verification | `CoachPlan` zod schema in `src/lib/ai-features.ts`; retry once; friendly error otherwise | `FormCheckResult` schema; low-confidence + retake advice for unclear photos | `RetentionResult` schema; member IDs validated against real member list, names/phones taken from DB, never from AI |
| Stored | `ai_plans` (inputs, plan, model, feedback) | `ai_form_checks` (result, model, feedback; **photo not stored**) | `ai_retention_runs` (result, model, created_by) |
| Daily limit | 5/member | 10/member | 10 runs |

**Prompts** are versioned in `src/lib/prompts.ts` (`PROMPT_VERSION`) with
role, task, rules, output format and safety rules (no medical diagnosis,
trainer supervision encouraged, budget-aware Pakistani food). All provider
code is isolated in `src/lib/ai.ts` so the provider can be switched in one
file. Member phone, email and roll number are **never** sent to the AI
provider.

**Depth: Level 3 (Engineered).** Not a wrapper: outputs are structured,
schema-validated and rendered as UI; the coach is history-aware (attendance +
previous plan); form check combines vision with structured coaching output;
retention combines server-computed behavioural signals with AI judgement and
message drafting; every result is stored with feedback, creating a quality
feedback loop.

**Accuracy measurement plan and results:** the evaluation was run on the
live app on 13 Dec 2026 — 20 AI Coach profiles, 5 AI Form Check inputs
and 2 AI Retention live runs (27 inputs, within the guide's 20–50
requirement), scored honestly in `docs/TEST_CASES.md` Section 3. Coach
generation succeeded 20/20, but quality scoring found real failures
(eggs in all 5 vegetarian plans, calorie/protein misestimates, injury
limitations acknowledged in text but ignored in exercise selection,
equipment violations, invented foods); Form Check detection was 5/5 with
mismatch handling 1/2; Retention flagged 8 members in one run and 2 in
another the same day (variance recorded as a limitation). Prompt v2
tuning was applied in response; the after-tuning retest is still pending
and no improvement is claimed until it is run.

## 7. Features (MoSCoW)

**Must have (built, live):** public site + join form; admin + member
authentication (roll-number portal login, forced first password change);
member/payment CRUD with automatic expiry; QR attendance; member portal
(plan, countdown, payments, streak, badges); AI Coach; AI Form Check;
AI Retention; expiry reminder emails; daily report email; responsive
mobile-first UI.

**Should have (built, live):** badges + public leaderboard + Member of the
Month; exercise library (58 exercises, animated demos) + nutrition
calculator; announcements; expenses + monthly profit/loss; CSV export;
WhatsApp renewal links; AI feedback buttons and history.

**Could have:** Google Sheets mirror (code exists, not connected);
reception staff logins (architecture/RLS ready); member weight tracker;
online payment gateway (documented 501 extension point only).

**Won't have (now):** native mobile app; live online card/Easypaisa payment
collection (needs merchant KYC); biometric attendance; multi-branch support;
storing form-check photos.

## 8. Tech stack

Path A (Next.js full-stack), as recommended by the guide.

| Layer | Choice |
|---|---|
| Frontend | Next.js 16 (App Router) + React 19, custom CSS (HUD theme), Three.js (CDN, homepage 3D journey) |
| Backend | Next.js server actions + route handlers (Node.js) — all business logic, AI calls and DB access server-side |
| Database | Supabase Postgres (Singapore region) with Row Level Security; SQL migrations in `supabase/migrations/` |
| Auth | Supabase Auth (admin email/password; members roll-number login mapped server-side; forced temp-password change) |
| AI | Groq API (`openai/gpt-oss-120b` text, `qwen3.8-27b` vision, free tier) via REST `fetch`, no SDK; zod validation |
| Email | Gmail SMTP (nodemailer) from the gym Gmail account with an app password |
| Hosting | Vercel (Hobby, free subdomain, functions in Singapore `sin1`), Vercel Cron for daily jobs |
| Validation | zod on every form/API/AI output |

## 9. Architecture

```mermaid
flowchart LR
  subgraph Browser["User's browser (phone/laptop)"]
    UI[Next.js pages: public site, member portal, admin]
  end
  subgraph Vercel["Vercel (Singapore sin1)"]
    SA[Server actions + API routes<br/>auth, validation, business logic]
    AI[src/lib/ai.ts<br/>Groq REST client]
    CRON[Vercel Cron 21:00 PKT<br/>/api/cron/daily]
  end
  DB[(Supabase Postgres<br/>+ Auth + RLS)]
  GEM[Groq API<br/>openai/gpt-oss-120b text<br/>qwen3.8-27b vision]
  SMTP[Gmail SMTP<br/>welcome / reminders / reports]
  UI -->|HTTPS| SA
  SA --> DB
  SA --> AI --> GEM
  CRON --> SA
  SA --> SMTP
```

The browser never talks to the database (except via RLS-protected anon
reads of public plans) or to the AI provider directly; secret keys live only
in Vercel environment variables.

## 10. Data & privacy

Stored: member name/phone/email/plan/dates, payments, attendance dates,
expenses, announcements, AI inputs/results/feedback, integration/reminder/
report logs. Protections: Supabase Auth with hashed passwords (provider),
RLS policies (members see only their own rows; retention admin-only; anon
sees only active plans), server-side role checks, secrets only in env vars,
generic login errors (no account-existence leak). AI privacy: phone/email/
roll never sent to the AI provider; form-check photos analysed in-memory and
discarded, never stored; retention prompt contains names + behavioural
signals only, and WhatsApp messages are sent manually by the owner.
Consent wording to use before quoting any member (Hamza must actually
ask and record the answer): "I am doing a university project about the
gym system. Can I ask you a few questions / watch you try the member
portal, and quote your answers anonymously (first name only) in my
report? You can stop at any time." For AI Form Check photos, separate
explicit consent is required before any photo is taken or uploaded, and
the photo is analysed and discarded, never stored. Privacy note: member
phone, email and roll number are never sent to the AI provider, and
public pages show first name + last initial only.

## 11. Top 3 risks & fallbacks

1. **AI gives unsafe or poor advice** (wrong form correction, unsuitable
   plan). Fallback: structured prompts with safety rules, disclaimers,
   confidence + retake advice, feedback buttons, daily limits, trainer
   supervision messaging; evaluation set to measure quality before demo.
2. **Free-tier limits** (Groq quota, Vercel Hobby cron timing, Supabase
   free project pausing). Fallback: per-user daily AI limits, friendly
   "busy/being set up" errors, provider isolated in one file (`src/lib/ai.ts`)
   to switch models/providers, data still visible in admin if an email/cron
   run is missed.
3. **Members don't adopt the portal/QR** (habit, wrong email addresses).
   Fallback: WhatsApp renewal links, admin manual mark-present, resend
   portal login, leaderboard/badges as motivation; user testing with real
   members to find friction. Adoption observations so far (13 Dec 2026):
   the system holds 12 members (11 active, 1 pending) with real check-ins
   feeding the public leaderboard and badges; members joined through the
   website and received portal logins by email once a Gmail app-password
   failure was diagnosed from the integration log and fixed the same
   evening; one member's wrong email address on file blocked her welcome
   email, confirming the wrong-email risk and the admin resend workaround.

## 12. Timeline

The system was built iteratively and deployed early on Vercel. Done:
live app, three AI features, AI evaluation set (27 inputs), GitHub
repository + README, final report (DOCX/PDF, 18 figures), presentation
slides, instructor test account, Colab explanation notebook. Remaining
semester work for Hamza: genuine member interviews, user testing with
5 members, demo video, problem diary, after-tuning AI retest, and viva
preparation (see `docs/VIVA_PREP.md` and `docs/HAMZA_TASKS.md`).
[TO COMPLETE by Hamza: map these to your instructor's announced
milestone dates.]

| Phase | Deliverable |
|---|---|
| Discover | Idea pitch, member interviews [TO COMPLETE] |
| Propose | This proposal |
| Design | `docs/DESIGN.md` |
| Build | Live app on Vercel (done, iterative deploys) |
| AI | Coach + Form Check + Retention (done; evaluation done 13 Dec 2026, 27 inputs; after-tuning retest pending) |
| Test | `docs/TEST_CASES.md` execution (functional/API pass done 13 Dec 2026; signed-in cases + user testing [TO COMPLETE]) |
| Submit | Report PDF/DOCX, slides, test account FF0025 (done); demo video [TO COMPLETE] |

## 13. Idea Quality Test (guide Section 4)

Scored honestly; criterion 1 cannot be a 2 until interviews are done.

| # | Criterion | Score | Justification |
|---|---|---:|---|
| 1 | Real user | 1 | Specific users (FORGE FITNESS members + owner) exist and use the live system; 5 formal interviews still [TO COMPLETE] |
| 2 | Real, frequent pain | 2 | Fees/expiry/attendance/training guidance are daily–weekly; missed renewals cost real PKR revenue |
| 3 | AI is essential | 2 | Remove AI and members lose personal plans/form feedback and owner loses churn warnings — the differentiating core |
| 4 | More than one AI call / pipeline | 2 | Three features, each validate → context → model → zod-verify → store → feedback |
| 5 | Data and memory | 2 | Attendance/payment history feeds coach + retention; AI results and feedback stored per member |
| 6 | Actionable output | 2 | Follow the plan, fix the form cue, message the at-risk member on WhatsApp |
| 7 | Feasible | 2 | Built and live on free Vercel + Supabase + Groq free tier |
| 8 | Differentiated | 2 | Gym's own live data + local payments/food; passes the ChatGPT test (history, storage, workflow) |
| | **Total** | **15 / 16** | No zero in criteria 1, 3, 7; criterion 1 rises to 2 after genuine interviews |

