# Final Report — FORGE FITNESS: AI-Powered Gym Management & Coaching System

**Student:** Hamza Khurram — 70177844, BS-RAI (A)
**Live application:** https://forge-fitness-omega-one.vercel.app
**Repository:** https://github.com/HamzaKhurram53/forge-fitness
**Date:** 18 December 2026 (updated)

> Evidence note: this report describes a system built and running for a real
> gym in DHA Phase 3, Lahore. Only results actually observed are reported as
> results. Screenshots (18 figures in the DOCX/PDF), the instructor test
> account (FF0025), the AI evaluation (27 inputs plus a 3-plan targeted
> retest), functional/API tests (13 and 18 Dec 2026), a five-person user
> test reported by Hamza, and the demo video are recorded below with their
> limitations stated; nothing has been invented. Genuinely open items are
> stated as limitations/future work, not claimed as done.

## Table of contents

1. Introduction
2. Literature review / existing solutions
3. Requirements
4. System design
5. Implementation
6. Testing
7. Results, discussion and limitations
8. Conclusion and future work
Appendix A: AI-tool usage declaration · Appendix B: Links and test account

---

## 1. Introduction

### 1.1 Problem statement

Small independent gyms in Pakistan typically run on a paper register, a
WhatsApp number and the owner's memory. At FORGE FITNESS (DHA Phase 3,
Lahore; open 10 AM – 11 PM) this caused concrete problems:

- **Fees and expiry tracked manually.** Plans cost PKR 7,000/month,
  20,000/3 months, 40,000/6 months, 84,000/year, admission PKR 3,000 and
  personal training PKR 15,000. Missing a renewal date means lost revenue;
  members also forget their own expiry date.
- **Attendance not recorded systematically**, so neither owner nor member
  could see consistency or streaks — and a member who stops coming, the
  earliest warning sign of non-renewal, went unnoticed.
- **Generic training advice.** A personal trainer costs PKR 15,000 extra;
  members without one train without a structured plan, eat without targets,
  and get no form feedback.
- **No early-warning system** for churn, and the daily/monthly money picture
  (collections vs rent, salaries, electricity) required manual calculation.

These decisions happen daily/weekly for every member; expiry and
profit/loss are monthly. The cost of the problem is lost renewals, owner
time, and members quitting because they see no progress or guidance.

**Interview evidence:**
User Interviews — FORGE FITNESS

Method: semi-structured interviews, 5 questions each (current tracking, problems, workout/diet decisions, exercise form, why members quit). Conducted by Hamza; notes written up from his records.

Interview 1 — Hamza, Gym Owner (FORGE FITNESS, DHA Phase 3, Lahore)
Date: 13 December 2026
•	Before the system: "On registers, like I used to do it manually." Members, fees, and expiry dates were kept in a paper register.
•	Problems: "Sometimes I forgot the member's payments, members forgot to mark attendance." Payment follow-up and attendance relied on memory; there was no automatic expiry reminder or daily summary.
•	Workout/diet decisions: Members mostly follow "social platforms like Instagram, influencers" rather than a personalized plan.
•	Exercise form: "Some people ask, some do wrong and some do with right form without asking." Incorrect form often goes uncorrected because members don't ask and staff can't watch everyone.
•	Why members quit: "Because of their tiring routine, cold weather, lack of facilities and more." Motivation drops and nobody notices early enough to bring them back.
•	Design implications: Automatic expiry reminders + daily report (register replacement), QR attendance (no forgotten marking), AI Coach (personal plan instead of influencer content), AI Form Check (form feedback without needing to ask), AI Retention (spot members drifting away and message them).

Interview 2 — Ali, 24 — University Student & Beginner (Joining for 2 months)
Interviewer: Mind if I ask you a few quick questions for a project and quote your answers?
Ali: Yeah, sure, go ahead.
1.	How do you track your membership and expiry date? Ever missed a renewal?
I honestly don’t track it at all. I just pay month-to-month in cash at the front desk, and I usually find out it’s expired when the guy at the counter stops me on my way in. It’s happened twice already—super awkward when you’re already in your gym clothes.
2.	How do you decide your workout and diet — trainer, Instagram/YouTube, or guessing?
Mostly Instagram Reels and guessing. I can’t afford a personal trainer right now, so I save workouts I see online and try to copy them. For diet, I just try to eat more chicken and eggs and cut down on chai and parathas, though I have no idea how much protein I actually need.
3.	Ever unsure if your exercise form is correct? What did you do?
All the time, especially with deadlifts and squats. Usually, I look around to see if someone experienced is nearby and ask them to check, or I try to watch myself in the mirror. Sometimes I just skip the exercise altogether because I’m scared of hurting my back.
4.	Why do people quit the gym? What would bring them back?
People expect results in three weeks, don’t see abs, and lose motivation. Also, feeling lost when you walk in makes you not want to come back. Having a clear, simple plan where you actually see small progress every week would keep people coming.
5.	If an app gave personal workout + diet plans, checked form from a photo, and reminded before expiry — would you use it? Why?
Definitely, especially if it’s affordable or free for basics. Having a form check without paying for a personal trainer would save me a lot of anxiety, and the renewal reminder would save me from getting stopped at the door.

Interview 3 — Ayeza, 31 — Corporate Marketing Manager (Regular for 1.5 years)
Interviewer: Do I have your permission to record and quote your responses for some user research?
Ayeza: Of course, happy to help.
1.	How do you track your membership and expiry date? Ever missed a renewal?
I put a reminder on my Google Calendar because my gym’s system is pretty old-school—they just write it in a register. I missed a renewal once when I was traveling for work, and by the time I got back, I had missed the early-bird renewal discount.
2.	How do you decide your workout and diet — trainer, Instagram/YouTube, or guessing?
I hired a trainer for my first three months to learn the basics, and now I follow a structured program I found on YouTube. For diet, I track my calories on an app and meal-prep on Sundays, though adjusting it when my work schedule gets crazy is tough.
3.	Ever unsure if your exercise form is correct? What did you do?
Yes, whenever I try a new cable machine or isolation movement. I usually prop my phone up against my water bottle, record a quick video of my set, and compare it to a tutorial video right there on the gym floor.
4.	Why do people quit the gym? What would bring them back?
Time and burnout. Work gets busy, you miss one week, feel guilty, and suddenly two months have passed. Flexible, shorter 30-minute express workouts for busy days and gentle check-ins—rather than feeling like you failed—would help people restart.
5.	If an app gave personal workout + diet plans, checked form from a photo, and reminded before expiry — would you use it? Why?
I’d use it if the workout and diet plans actually adapted to my schedule and local food options. Right now, I’m juggling three different apps for workouts, calories, and reminders, so having it all in one clean interface would be great.

Interview 4 — Fahad, 42 — Business Owner (Consistent lifter for 8+ years)
Interviewer: Can I ask you five quick questions about your gym routine and quote you?
Fahad: Sure, just make it quick—I’m between sets.
1.	How do you track your membership and expiry date? Ever missed a renewal?
I buy an annual membership every January, so it’s easy to remember. The gym manager also knows me well and sends me a WhatsApp message a week before it ends. Never missed one.
2.	How do you decide your workout and diet — trainer, Instagram/YouTube, or guessing?
Neither—at this point, it’s just years of experience. I run a standard push-pull-legs split and adjust weights based on how my joints feel. For diet, I eat clean home-cooked food, keep portions controlled, and don’t overcomplicate it.
3.	Ever unsure if your exercise form is correct? What did you do?
Not anymore, though I’m careful with heavy shoulder presses because of an old rotator cuff issue. If something feels off, I drop the weight immediately and warm up properly.
4.	Why do people quit the gym? What would bring them back?
No discipline. Everyone joins in January or right before a wedding, goes too hard in week one, gets sore, and quits. Honestly, nothing brings them back until the next big event unless they build a real habit.
5.	If an app gave personal workout + diet plans, checked form from a photo, and reminded before expiry — would you use it? Why?
Probably not, to be honest. I like keeping my phone in my locker while I train, and I already know what works for my body. An app like that sounds great for beginners, though.

Interview 5 — Hania, 27 — Freelance Designer (On-and-off gym goer for 3 years)
Interviewer: Hi! Mind if I ask you a few questions about your gym experience and quote your answers?
Hania: Not at all, go right ahead!
1.	How do you track your membership and expiry date? Ever missed a renewal?
I usually take a photo of the paper receipt they give me, which immediately gets buried in my camera roll. I’ve missed renewals plenty of times—mostly because once it expires, I tell myself I’ll renew "next Monday," and then I end up taking a whole month off.
2.	How do you decide your workout and diet — trainer, Instagram/YouTube, or guessing?
TikTok and YouTube fitness influencers, 100%. I’ll see a "15-minute glute workout" or a "what I eat in a day" video and try it for a week until I get bored and switch to something else.
3.	Ever unsure if your exercise form is correct? What did you do?
Yes, especially with hip thrusts and Romanian deadlifts—I often feel it in my lower back instead of my legs. I usually just look up "why does my lower back hurt during RDLs" on Google when I get home, because I’m too shy to ask anyone at the gym.
4.	Why do people quit the gym? What would bring them back?
Intimidation and boredom. Walking into the free-weights section when it’s crowded feels intimidating, and doing the same treadmill routine gets boring fast. A welcoming community or having a clear plan so you walk in knowing exactly what to do would bring me back faster.
5.	If an app gave personal workout + diet plans, checked form from a photo, and reminded before expiry — would you use it? Why?
Yes, I’d definitely download it! The form check feature alone would give me so much more confidence to use the free weights without feeling like people are watching me mess up.

Themes Across Interviews
1.	Membership Tracking & Missed Renewals
o	Common Problem: Gyms rely on manual registers or paper receipts, leaving members to track expiry dates themselves. Missing a renewal creates awkwardness at reception, causes members to lose early-bird discounts, or triggers accidental multi-week breaks ("I'll renew next Monday").
o	Key Quotes:
	"I usually find out it’s expired when the guy at the counter stops me on my way in... super awkward when you’re already in your gym clothes." — Ali (24)
	"Once it expires, I tell myself I’ll renew 'next Monday,' and then I end up taking a whole month off." — Hania (27)
o	Feature Mapping → Automated Expiry Reminders & One-Tap Renewal Alerts: Push/WhatsApp notifications 5–7 days before expiry with an easy renewal option prevent unintended drop-offs and front-desk friction.
2.	Unstructured Workouts & Diet Confusion
o	Common Problem: Most beginners and casual lifters cannot afford personal trainers and rely on scattered Instagram/TikTok reels or guesswork. Even intermediate lifters struggle to adapt diets to busy schedules or local food options and juggle multiple apps.
o	Key Quotes:
	"I just try to eat more chicken and eggs and cut down on chai and parathas, though I have no idea how much protein I actually need." — Ali (24)
	"Right now, I’m juggling three different apps for workouts, calories, and reminders, so having it all in one clean interface would be great." — Ayeza (31)
o	Feature Mapping → Personalized Workout & Local Diet Generator: Tailored workout splits (including 30-minute express options for busy days) paired with macro/meal plans built around every day local foods in a single app.
3.	Form Anxiety & Fear of Injury
o	Common Problem: Newer and on-and-off members feel self-conscious asking trainers or strangers for help on the gym floor. As a result, they either skip compound exercises (squats, deadlifts, RDLs), risk lower-back pain, or awkwardly prop up their phones to self-diagnose.
o	Key Quotes:
	"Sometimes I just skip the exercise altogether because I’m scared of hurting my back." — Ali (24)
	"I usually just look up 'why does my lower back hurt during RDLs' on Google when I get home, because I’m too shy to ask anyone at the gym." — Hania (27)
o	Feature Mapping → AI Photo/Video Form Checker: Private, instant posture feedback from a quick photo or clip gives users the confidence to use free weights safely without needing a paid trainer.
4.	Gym Drop-Off & Retention Barriers
o	Common Problem: Members quit due to lack of visible early progress, gym-floor intimidation, routine boredom, or falling off track after missing a single busy week. (Note: Veteran lifters with 8+ years of experience do not need app guidance, confirming our core target audience is beginners to intermediate members aged 18–35.)
o	Key Quotes:
	"Work gets busy, you miss one week, feel guilty, and suddenly two months have passed." — Ayeza (31)
	"Walking into the free-weights section when it’s crowded feels intimidating... walking in knowing exactly what to do would bring me back faster." — Hania (27)
o	Feature Mapping → Guided Daily Checklists, Progress Tracking & Re-Engagement Nudges: Walking in with a clear, step-by-step daily plan removes gym anxiety, while gentle "restart" plans help members bounce back after missed weeks.


### 1.2 Aim and objectives

Build and deploy a full-stack web application that (a) runs the whole gym —
joining, payments, QR attendance, reminders, reports — and (b) uses AI as
its core differentiator: every member gets a personal workout + nutrition
plan and photo-based form feedback, and the owner gets an AI churn-risk
analysis with drafted follow-up messages. The system must work on a phone,
cost nothing to run (free tiers), and fit local reality: cash / bank /
Easypaisa / JazzCash / card payments, PKR pricing, Pakistani food.

### 1.3 Target users

**Primary — gym member:** a 20–35-year-old student or young professional in
DHA Lahore, smartphone-first, comfortable with WhatsApp and Easypaisa/
JazzCash. Goals: know my plan/expiry, check in quickly, follow a plan that
fits local food and budget, see my streak/badges, be reminded before expiry.

**Secondary — gym owner/admin:** runs reception and training; needs one
dashboard for members, payments, attendance, expenses, profit/loss,
announcements and retention follow-ups, plus an automatic daily report.
One admin login is used currently; a restricted reception role exists in
the architecture for later.

### 1.4 Scope

In scope and live: public website + join form; admin and member
authentication; member/payment management with automatic expiry; permanent
QR attendance; member portal; badges/leaderboard; exercise library +
nutrition calculator; announcements; expenses and profit/loss; expiry
reminder and report emails; three AI features (Chapter 5). Out of scope:
native mobile app, live online payment collection (needs merchant KYC),
biometric attendance, multi-branch support, storing form-check photos.

## 2. Literature review / existing solutions

| Alternative | What it offers | Gap for this user |
|---|---|---|
| Manual register + WhatsApp (status quo) | Familiar, free | No automatic reminders, no attendance history/streaks, no profit/loss, no personal plans; owner memory is the database |
| Generic gym-management SaaS | Member/payment CRUD, sometimes apps | Paid subscriptions priced for chains, card-payment assumptions, no cash/Easypaisa/JazzCash-first workflow, no AI coaching/form/retention built on the gym's own attendance data |
| Asking ChatGPT / a general chatbot | Instant generic workout/diet text | Knows nothing about the member's plan, attendance streak or previous plan; no stored history or feedback; foreign-food meal plans; cannot check the member in, remind before expiry, or warn the owner about churn |
| Fitness / workout-tracker apps | Exercise libraries, logging | Separate from membership/fees/attendance; another account to maintain; owner sees nothing |

**The gap this project fills:** one system where operational data
(membership, payments, QR attendance) *feeds* the AI — plans adapt to
attendance and previous plans, form checks are saved per member, retention
risk is computed from real check-in behaviour — with local payments, local
food and PKR pricing. This is also why the project passes the guide's two
tests: remove the AI and the personal guidance + churn warning (the
differentiator) disappears; and unlike a chatbot, the AI works from stored
gym data with history, feedback and workflow integration.

## 3. Requirements

### 3.1 Functional requirements (MoSCoW)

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
online payment gateway (documented HTTP 501 extension point only).

**Won't have (now):** native app; live online payment collection;
biometrics; multi-branch; storing form-check photos.

### 3.2 Main user flow

1. Visitor sees plans, exercises, nutrition calculator and leaderboard on
   the public site and submits the join form (optional PT add-on).
2. System creates a **pending** member with a roll number (e.g. FF0001),
   auto-creates a portal login and emails the temporary password.
3. Member pays at reception; admin records the payment — status flips to
   active and expiry is set/extended from max(today, current expiry).
4. Member signs in by roll number, changes the temporary password, sees
   plan, expiry countdown, payments, streak, badges, announcements.
5. Each visit the member scans the permanent entrance QR to check in;
   streaks, badges and leaderboard update.
6. Member uses **AI Coach** for a personal plan and **AI Form Check** for
   photo form feedback (photo analysed, never stored).
7. Owner manages the gym in admin, runs **AI Retention** for at-risk
   members with drafted WhatsApp messages; the system emails members
   2 days before expiry and sends the owner a daily report (monthly
   profit/loss on the 1st).

### 3.3 Non-functional requirements

Responsive at 360px and on laptop; server-side validation of every input
(zod); authentication with hashed passwords (Supabase Auth) and per-user
data isolation (server guards + Row Level Security); secrets only in
server environment variables; per-user daily AI usage limits; loading /
empty / error states in the UI; graceful degradation if an external
service (AI, email) is unavailable; zero running cost on free tiers.

### 3.4 User stories

Eight user stories with acceptance criteria (join online, portal login, QR
attendance, AI Coach, AI Form Check, AI Retention, reminders/reports,
record payment) are specified in `docs/DESIGN.md` in the repository.

## 4. System design

### 4.1 Architecture

Next.js 16 (App Router) full-stack application on Vercel (functions in
Singapore, `sin1`, near the database), Supabase Postgres + Auth + RLS
(Singapore), Groq AI API, Gmail SMTP for email, Vercel Cron for daily jobs.
The browser never calls the AI provider or the service-role database
client directly; all business logic, AI calls and secret keys stay
server-side. Pages are server components, mutations are server actions,
and a few route handlers serve public/cron needs (`/api/join`,
`/api/leaderboard`, `/api/cron/daily`, CSV export). Every protected entry
checks authentication server-side (`requireMember()` / `requireStaff()` /
cron secret). The architecture diagram is Figure 2 in
`docs/FINAL_REPORT.docx` (drawn from this section and the Mermaid diagram
in `docs/DESIGN.md`).

### 4.2 Database schema

Fourteen tables, created by versioned SQL migrations in
`supabase/migrations/` (000001 initial … 000008 AI features): `profiles`
(staff roles), `plans`, `settings`, `members` (roll number, status, dates,
admission/PT flags), `payments`, `expenses`, `announcements`,
`attendance` (unique member+date), `reminder_logs`, `report_logs`,
`integration_logs`, and the AI tables `ai_plans`, `ai_form_checks`,
`ai_retention_runs` (inputs/results as JSONB, model name, feedback).
RLS: anonymous users read active plans only; members select only their own
rows plus active announcements; reception (future) has limited
member/payment access; admin has full access; the service role is
server-only.

### 4.3 Key design decisions

- **Roll-number login:** members sign in with FF0001 + password; the server
  maps the roll number to the linked Supabase Auth account, so members
  never need to remember which email they used. Temporary password
  `12345678` must be changed on first login.
- **Calculated states:** stored status is pending/active/cancelled;
  "expiring" (≤7 days) and "expired" are calculated from the expiry date,
  so they can never go stale.
- **Permanent QR:** entrance token is an HMAC of the server secret —
  print once. Trade-off (stated honestly): a photographed code could be
  used from home; the owner chose lifetime convenience; rotating the
  secret invalidates the printed code. Check-in is once per day, active
  members only.
- **Manual payments:** cash/bank/Easypaisa/JazzCash/card are recorded by
  the admin after receipt; the system never claims to detect payments
  automatically. A documented webhook extension point exists for a future
  Safepay/PayFast merchant integration.
- **AI privacy:** member phone, email and roll number are never sent to
  the AI provider; form-check photos are analysed in memory and discarded;
  retention WhatsApp messages are drafts the owner sends manually.

## 5. Implementation

### 5.1 Technology stack

| Layer | Choice |
|---|---|
| Frontend | Next.js 16 (App Router) + React 19, custom CSS (HUD theme for admin/portal), Three.js via CDN for the homepage 3D journey |
| Backend | Next.js server actions + route handlers (Node.js) |
| Database | Supabase Postgres (Singapore) with Row Level Security; SQL migrations in repo |
| Auth | Supabase Auth (admin email/password; member roll-number login; forced temp-password change) |
| AI | Groq API — `openai/gpt-oss-120b` (text), `qwen/qwen3.8-27b` (vision), free tier, REST via fetch, no SDK |
| Email | Gmail SMTP (nodemailer) from the gym Gmail account with an app password |
| Hosting | Vercel Hobby (free subdomain, Singapore functions), Vercel Cron |
| Validation | zod on every form, API input and AI output |

### 5.2 The AI pipeline (all three features)

One engineered pipeline, as required by the guide: **(1) input →
(2) validate** (auth, zod schema, file type/size, per-user daily limit) →
**(3) prepare** with stored context (attendance history, previous plan,
computed signals) → **(4) model call** (JSON mode, temperature 0.4, 45s
timeout) → **(5) verify** output against a zod schema, one stricter retry
on invalid JSON → **(6) store** result + model + timestamp →
**(7) present** as designed UI with feedback buttons; feedback is stored
and forms a quality loop. All provider code is isolated in
`src/lib/ai.ts`; versioned prompts live in `src/lib/prompts.ts`; schemas,
limits and signal computation in `src/lib/ai-features.ts`. Failure
handling: missing key → friendly "being set up" message; timeout /
rate-limit / provider error → friendly retry message with no internals
leaked; invalid output after retry → friendly error, nothing bogus stored.

**Provider note (honest engineering record):** the AI features were first
built on the Google Gemini API. Gemini 2.5 Flash was retired on
1 December 2026 (404 for new keys), and Google then blocked free-tier keys
for the gym account (401/403, key generation failing). Because all
provider code sits in one file, the provider was switched to Groq
(`openai/gpt-oss-120b` text, `qwen/qwen3.8-27b` vision — Groq's Llama
models had been retired on the free tier) with no changes to prompts,
schemas, UI or database. This is the practical benefit of the Stage 6
design rule.

### 5.3 AI Coach — `/portal/coach`

Member enters goal (lose fat / build muscle / strength / general),
experience, days/week (2–6), session length, equipment, limitations,
weight/height/age/sex and diet preference. Context added server-side:
membership plan, PT flag, attendance streak and visits this month, and the
previous plan summary — so a returning member's new plan builds on the old
one. Output (zod-verified JSON): summary, weekly schedule (day, focus,
exercises with sets/reps/rest/notes), nutrition (calories, protein/carbs/
fats, water, budget-aware Pakistani meal ideas — roti, daal, chicken, eggs,
dahi), progression tips and safety notes, with a not-medical-advice
disclaimer. Plans are saved to `ai_plans` with history and
"fits me / not quite" feedback. Limit: 5 plans/day/member.

### 5.4 AI Form Check — `/portal/form-check`

Member selects an exercise and uploads a photo (compressed in the browser
to ≤1280px JPEG; server validates mime type jpeg/png/webp and ~4MB cap).
The vision model assesses only what is visible and returns zod-verified
JSON: exercise detected, overall score 1–10, what's good, corrections
(issue, fix, coaching cue), safety warnings, confidence and disclaimer.
Unclear or no-person photos return low confidence with retake advice
instead of invented analysis. Results are saved to `ai_form_checks` with
"accurate / not accurate" feedback; **the photo is never stored**.
Limit: 10 checks/day/member.

### 5.5 AI Retention — `/admin/retention`

Admin-only. The server first computes behavioural signals per
active/pending member — days since check-in, visits in the last 30 days vs
the previous 30, current streak, days to expiry, status, plan, PT flag —
then the AI classifies churn risk and drafts a follow-up. Output:
summary plus at-risk list (risk level, reasons, suggested action, drafted
WhatsApp message). Member IDs in the AI output are validated against the
real member list and names/phone numbers are taken from the database,
never from the AI; wa.me links are built server-side. Runs are saved to
`ai_retention_runs`, the last run is shown, limit 10 runs/day, and the UI
states clearly that this is a suggestion — the owner decides and sends
messages manually.

### 5.6 AI depth

Level 3 (Engineered): history-aware structured generation, vision +
structured coaching output, server-computed signals + AI judgement +
message drafting, schema verification with retry, stored results and a
feedback loop. Not Level 4 — no custom-trained model; stated honestly.

### 5.7 Other implementation highlights

Cinematic scroll-driven 3D homepage with fixed header and mobile menu;
exercise library (58 exercises, animated SVG demos, muscle/equipment
filters) and a Mifflin-St Jeor nutrition calculator; 13 computed badges,
public leaderboard (first name + last initial only) and Member of the
Month; announcements; expenses and monthly profit/loss with charts; CSV
exports; expiry reminders exactly 2 days before expiry (once per member,
logged) and daily/monthly owner reports via cron at 21:00 PKT; homepage
statically generated with hourly revalidation and functions co-located
with the database for speed.

Screenshots: 15 live-system screenshots captured by Hamza on 13 Dec 2026
(homepage hero, feature cards, plans/pricing, exercises, nutrition
calculator, leaderboard, badges, join form, member-portal login, staff
login, admin dashboard with member phone numbers redacted, member portal
dashboard, AI Coach saved plan, AI Form Check upload interface, AI
Retention with WhatsApp draft) are Figures 4–18 in
`docs/FINAL_REPORT.docx` / `docs/FINAL_REPORT.pdf`, alongside the logo
(Figure 1), architecture diagram (Figure 2) and the AI Form Check
evaluation test-input photo (Figure 3).

## 6. Testing

Honesty rule: a test is marked Pass only where there is real evidence from
development/live verification. The full 32-case table, API test plan and
AI evaluation design are in `docs/TEST_CASES.md`; cases not yet executed
are recorded with their actual status there and below.

### 6.1 Verified during development (live URL)

Public homepage loads with correct prices/timings/join form; join creates
a pending member with correct total due (PKR 10,000 Monthly + admission;
25,000 with PT add-on) and welcome email (throwaway members, deleted
after); admin login works after the gym-email migration; member first
login forces password change and the roll number is not shown inside the
portal; roll-number login formats (FF0001 / FF-0001 / case / spaces)
accepted; recording a payment flips pending → active with correct expiry;
QR check-in marks attendance once per day with streak/visits; leaderboard
exposes first name + last initial only; AI pages redirect to login when
signed out; first automatic 21:00 PKT cron run verified (daily report
sent); mobile navigation confirmed by the owner on his phone; nutrition
calculator worked example verified (80kg/175cm/25y moderate maintain →
2,749 kcal, 144g protein).

### 6.2 AI feature verification — 13 December 2026 (live, Groq)

All three AI features were tested end-to-end on the live application on
13 December 2026, using a throwaway member for the member features
(deleted afterwards; no real member data was altered):

| Feature | Test input | Observed result | Status |
|---|---|---|---|
| AI Coach | Build muscle, beginner, 4 days/week, full gym, 75kg, 175cm, 25, male, no restriction | Structured 4-day Upper/Lower plan generated; nutrition 2,800 kcal/day, 150g protein, 340g carbs, 85g fats, 3L water; saved to history; "fits me" feedback stored and shown after reload | Pass |
| AI Form Check | Squat, clear barbell back-squat photo | Score 9/10, high confidence, exercise correctly detected; strengths listed (depth, neutral spine, knee tracking); correction "heels lifting slightly — drive through mid-foot/heels", cue "Press the floor away"; safety warning included; saved to history; "accurate" feedback stored | Pass |
| AI Retention | Run analysis on the gym's 8 active/pending members | Analysis completed; 8 members flagged with summary ("most new members have not yet checked in…"), 3 high risk (no check-in since joining), 5 low risk (one visit in 30 days); WhatsApp draft links present for all flagged members; run saved and shown as "Last saved analysis" after reload | Pass |

Earlier the same day, the same Coach/Form Check test had passed on the
original Gemini model before Google blocked the keys (plan: 2,600 kcal,
150g protein; form check 8/10) — evidence that the pipeline, not one
provider, carries the feature.

### 6.3 Functional and API test passes (13 and 18 December 2026)

A curl-based functional/API pass was run against the live URL on
13 Dec 2026 (23:11 PKT; invalid and signed-out requests only — no member
created, no email sent). Results, recorded in full in
`docs/TEST_CASES.md` Section 2: homepage HTTP 200 with correct prices;
join validation rejects missing name, invalid phone/email, past start
date and invalid plan with HTTP 400 and creates no member; the honeypot
returns pretend-success; signed-out portal/AI/profile pages redirect
307 to `/portal/login` and admin pages to `/login`; the leaderboard API
exposes first name + last initial and visit/badge counts only; cron
endpoints without the secret return HTTP 401; CSV export signed out
returns HTTP 401; the payment-gateway webhook returns the documented
HTTP 501; an invalid check-in token shows the "scan the QR code at the
gym entrance" message. One honest failure: six rapid join requests from
one IP did **not** trigger the rate limit (the limiter is per serverless
instance), recorded as TC-05 not reproduced.

A signed-in pass was then run on 18 Dec 2026 with throwaway members
FF0041/FF0042 (deleted afterwards; member count back to 15, no real
member altered): TC-07 wrong-password login **Pass** (generic error
message shown, no dashboard); TC-10 portal data isolation **Pass**
(member A saw only their own data); TC-12/TC-13 renewal **Pass** (expiry
extended correctly, 18 Jan 2027 to 18 Feb 2027 on renewal, no days lost);
TC-14 duplicate-payment guard **Partial** (the duplicate was blocked, so
only one payment row was created, but no warning message was shown to the
admin — a UX gap recorded as a limitation); TC-16 pending and expired
check-in **Pass** (both blocked with a clear message, no attendance row);
TC-20 AI Coach invalid input **Pass** (validation error, no AI call, no
crash); TC-23 Form Check with no photo **Pass** (clear prompt to choose a
photo; an invalid file type was not separately verified). TC-21 and
TC-25 (AI daily limits) were deliberately skipped so as not to exhaust
the free-tier AI quota, and TC-24 (unclear photo) and TC-29 (expiry
reminder with a test member) were not run; these remain open items, not
claimed passes.

### 6.4 AI evaluation set

The AI Coach evaluation was run on the live app on the evening of
13 December 2026: 20 varied input profiles (goal, sex, age, bodyweight,
experience, equipment, diet preference, injuries, budget) generated through
4 throwaway members at the 5-plans/day limit (deleted afterwards; no real
member data altered, instructor account untouched). Full table and rubric
in `docs/TEST_CASES.md` Section 3.1.

**Generation success was 20/20** — every profile returned a complete
structured plan passing zod schema validation. Quality, scored honestly
per criterion (pass / partial / fail), was weaker:

| Criterion | Pass | Partial | Fail |
|---|---|---|---|
| Nutrition plausibility | 10/20 | 7/20 | 3/20 |
| Exercise–goal match | 3/20 | 17/20 | 0/20 |
| Diet compliance | 13/20 | 1/20 | 6/20 |
| Injury safety | 0/9 | 5/9 | 4/9 |
| Equipment compliance | 2/5 | 1/5 | 2/5 |

Main failure patterns: eggs prescribed in **all 5 vegetarian profiles**
(the model defaults to lacto-ovo vegetarian); protein above ~2.2 g/kg and
calories badly misjudged at bodyweight extremes (2,100 kcal for a 45kg
68-year-old woman; the same 2,100 kcal for an 88kg advanced member
training 6×90 minutes); injuries acknowledged in the safety text but still
loaded in the schedule (step-ups/sprints with knee pain, upright rows with
shoulder pain, wrist-loaded carries with wrist pain — injury safety scored
zero passes); equipment violations (bar work in dumbbell-only plans);
invented foods ("whey-vegan", "homemade whey") and expensive foods despite
a stated low budget; beginner-inappropriate movements (barbell deadlift,
kettlebell swings, burpees in week 1).

In response, the Coach prompt was tuned (prompt v2, 13 December 2026):
vegetarian explicitly defined as no eggs/meat/fish (eggs only for
eggetarian), protein capped at ≈2.2 g/kg, a calorie sanity check against
bodyweight/goal/training volume, exclusion of high-impact/loaded movements
for a stated injured joint, strict equipment-only programming, no invented
supplements, budget-only foods when budget is stated, beginner movement
exclusions, and recovery spacing between heavy squat/deadlift days.
**After-tuning retest (targeted, 13 December 2026).** Three profiles
aimed at the worst v1 failure patterns were re-run live against prompt v2
through a throwaway member (FF0034, deleted afterwards; member count back
to 12). This was a targeted check, not a re-run of all 20 profiles.
(1) Vegetarian / beginner / dumbbells only / knee injury: **pass** — no
eggs or meat, knee-friendly selection, dumbbell-only programming (minor
bench assumption), 2,100 kcal / 135 g protein; the eggs-in-vegetarian
failure did not recur. (2) Eggetarian stated in notes / intermediate /
full gym / shoulder injury: **pass** — eggs included as requested, no
meat, shoulder-conscious with no overhead press, 2,800 kcal / 135 g
protein (protein identical to Plan 1 despite a different profile, noted
as a plausibility question). (3) Low budget / beginner / bodyweight /
back pain: **partial fail** — chicken breast, 150 g paneer, brown rice
and basmati prescribed on the same day, so budget compliance remains
weak; back-conscious overall except a Superman extension flagged as
questionable for back pain; 2,500 kcal / 150 g protein. Conclusion: diet,
injury and equipment compliance improved versus v1 on the patterns
retested, while low-budget compliance is still weak. The retest also
exposed two form option gaps — no Eggetarian diet option and no Maintain
goal option — recorded as a UI improvement item. Full table in
`docs/TEST_CASES.md` Section 3.1.

**AI Form Check evaluation (5 inputs, evening of 13 December 2026).**
The same clear barbell back-squat photo was submitted five times through a
throwaway member (deleted afterwards) with different selected exercises.
Detection was **5/5** — the squat was correctly identified every time,
including when "Other: barbell back squat" was entered as free text
(8/10, high confidence, heels-lifting correction). Mismatch handling was
**1/2**: a bench-press selection was correctly rejected on retry
(0/10, low confidence, "Photo shows a squat, not a bench press"), but a
deadlift selection was only partially handled — the model detected the
squat at medium confidence yet did not explicitly reject the mismatch and
still awarded 8/10. Consistency was good: repeating the identical squat
submission scored 7/10 then 8/10 with the same detection and high
confidence, although the headline correction differed (heels lifting vs
bar position). One provider rate-limit error was encountered and surfaced
honestly as an error; the retry succeeded. Other planned photo types
(blurry, dark, no person, other exercises) were not run.

**AI Retention evaluation (two live runs, 13 December 2026).** The
earlier run flagged 8 of 8 active/pending members (3 high, 5 low). An
evening run over 9 members flagged only 2, both high risk and both
genuinely pending members who had never checked in (the instructor demo
account and a throwaway), with a summary noting 8 active members, none
expired and good retention. This variance between runs on the same day —
the member set had changed slightly, but borderline low-risk members were
treated differently — is recorded as a limitation reflecting model
non-determinism; no explanation beyond the observed data is claimed. The
owner-decides design (suggestions and WhatsApp drafts only, never
auto-sent) is the safeguard.

**Evaluation total:** 20 Coach profiles + 5 Form Check inputs + 2
Retention live runs = **27 inputs**, within the guide's 20–50 requirement,
plus 3 targeted after-tuning Coach retest plans.
Additional Form Check photo types (blurry, dark, no person, other
exercises) and Retention scenario fixtures remain future evaluation work.

### 6.5 User testing and device testing

**User testing — five friends/classmates, reported by Hamza:** Umar
Bokhari, Safa Shafiq, Fatima Kashif, Ryder Baunda and Nadeem Ilyas tested
the system, mostly on phones, the day after the website was made. Hamza
reports that they tried the main flows, that no problems or confusion
were reported, and that the general feedback was approximately "it's
actually good". **Limitation, stated honestly:** no notes, recordings,
task timings or per-person quotes were kept, so no per-user task table
can be reconstructed and none is invented here. This is therefore
reported as informal acceptance testing by five users, not as a
structured usability study; a structured, observed session with recorded
tasks and timings remains future work.

**Device/browser testing — partially recorded:** desktop Chrome
evidence is the owner's 15 live-system screenshots of 13 Dec 2026
(Figures 4–18); phone evidence is the owner's ongoing phone testing,
including confirming the always-visible mobile Member portal/Join
options and the personal-training add-on on 12 Dec 2026. Still
Still open (future work, not claimed): a second-browser pass,
slow-network check, full 360px scroll pass, and Lighthouse scores (not
runnable in the development VM; to be run from Hamza's laptop Chrome
DevTools).

## 7. Results, discussion and limitations

### 7.1 Results

The system is live and in real use at FORGE FITNESS:
https://forge-fitness-omega-one.vercel.app, with source at
https://github.com/HamzaKhurram53/forge-fitness. Members join online, pay
locally, check in by QR, and use the portal; the owner runs members,
payments, attendance, expenses and reports from one admin; reminders and
reports are emailed automatically. All three AI features work live on the
free Groq tier (Chapter 6.2): personalised plans that use attendance
history, photo form feedback with scores and cues, and churn-risk
analysis over real check-in behaviour with ready-to-send WhatsApp drafts.
Idea Quality Test self-score: 15/16, rising to 16/16 once the genuine
interviews in Chapter 1 are completed.

### 7.2 Discussion

The most instructive engineering events were provider failures, not code
failures: a retired Gemini model (404), Google blocking free-tier keys
(401/403), and Groq retiring its free-tier Llama models (404). Each was
diagnosed from server logs and fixed by changing a model name or one
provider file — validating the design decisions to isolate provider code,
verify AI output with schemas, degrade gracefully with friendly errors,
and cap usage per user. The remove-the-AI test also holds in practice:
without AI the app is a competent gym register; with AI it gives every
member guidance that otherwise costs PKR 15,000 for personal training,
and gives the owner churn warnings no register can produce.

### 7.3 Limitations (stated honestly)

- No live online payment collection — payments are recorded manually;
  a gateway needs merchant KYC (extension point documented, HTTP 501).
- Google Sheets mirror is coded but not connected; Supabase is the
  source of truth.
- Permanent QR trade-off: a photographed code could be used from home.
- Shared/wrong member emails can block portal-login auto-creation;
  admin reset/resend is the workaround (resend resets the password).
- Member profile/settings editing exists (name/phone, own row only);
  no self-service password reset yet (admin resend is the workaround).
- AI quality is measured by the 27-input evaluation set plus the
  3-plan targeted after-tuning retest (Chapter 6.4): diet, injury and
  equipment compliance improved on the patterns retested, but low-budget
  compliance remains weak and the full 20 profiles were not re-run.
  AI advice is general
  guidance with disclaimers, not medical advice, and form check sees one
  photo, not movement.
- Free-tier constraints: Vercel Hobby cron fires within the scheduled
  hour; Supabase free project may pause after inactivity; Groq free-tier
  rate limits are mitigated by per-user daily caps.
- One admin login currently; reception role is architected but unused.
- Personal training is a joining add-on; whether it recurs monthly is an
  open business question, and renewals currently exclude it.

## 8. Conclusion and future work

FORGE FITNESS meets the project brief: a real daily-life problem, AI as
the core (Level 3 engineered pipeline, three features), full-stack
Node.js/Next.js with a persistent database, authentication with per-user
isolation, live on Vercel and usable on phone and laptop, source on
GitHub with documentation. It is not a demo — it operates a real gym.

Future work, in priority order: strengthen the evidence base with a
structured, observed user-testing session (recorded tasks/timings), extra
Form Check photo types, a duplicate-payment warning message, a shared
rate-limit store, and Lighthouse/second-browser testing; connect
the Google Sheets mirror; reception staff logins; member weight/progress
tracker feeding AI Coach adaptation from feedback trends; online payments
via Safepay/PayFast once merchant accounts exist; self-service password
reset; Urdu UI option; rotating QR option for
stricter attendance; and, if usage grows, a paid AI tier or second
provider behind the same `src/lib/ai.ts` interface.

## Appendix A: AI-tool usage declaration

An AI coding assistant was used during development as a learning and
productivity aid — to help write, debug, test and deploy code under
Hamza's direction, and to draft documentation from the real codebase and
real test runs. Requirements, business decisions, pricing, testing on
real devices, and operation of the live gym are Hamza's. Test results
reported here were actually run and are recorded with dates in
`docs/TEST_CASES.md`, including failures and partial results (join
rate limit not reproduced, duplicate-payment warning missing, low-budget
AI compliance weak). User testing is reported only as Hamza described it
(five friends/classmates, mostly phones, no notes kept) with that
limitation stated; no per-user results are invented. Hamza can explain
and modify the submitted code.

## Appendix B: Links and test account

- Live application: https://forge-fitness-omega-one.vercel.app
- Repository: https://github.com/HamzaKhurram53/forge-fitness
- Documentation in repo: `docs/PROPOSAL.md`, `docs/DESIGN.md`,
  `docs/TEST_CASES.md`, `docs/VIVA_PREP.md`, this report.
- Instructor test account: dedicated demo member created (roll FF0025,
  pending, no payment recorded); credentials are given to the instructor
  in the submitted copy only, not published in this repository.
- Presentation slides: `docs/PRESENTATION.pptx` / `docs/PRESENTATION.pdf`
  (12 slides). Explanation-video notebook:
  `docs/FORGE_FITNESS_Explanation.ipynb` (Google Colab).
- Demo video: `FORGE_FITNESS_Demo_deep_voice.mp4` (4 min 22 sec,
  1920x1080) — a narrated screenshot slideshow with deep male voiceover
  covering the public site, member portal, admin portal, all three AI
  features and the evaluation. Stated honestly: it is not a live screen
  recording by Hamza; a live recording remains a stronger option.
