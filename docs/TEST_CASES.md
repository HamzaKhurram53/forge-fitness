# Testing — FORGE FITNESS

> Honesty rule: a test is only marked Pass where there is real evidence from
> development/live verification. Everything else is **[TO RUN]** for Hamza to
> execute on the live URL (https://forge-fitness-omega-one.vercel.app) and
> record the actual result. Never mark a test passed without running it.
> Use throwaway test members for destructive tests; never test on real members.

## 1. Functional test cases

| ID | Test case | Steps | Expected result | Actual | Status |
|---|---|---|---|---|---|
| TC-01 | Public homepage loads | Open live URL on phone + laptop | 3D homepage, plans/prices (7000/20000/40000/84000, admission 3000, PT 15000), timings 10 AM–11 PM, join form visible | Homepage verified loading with correct prices/timings after deploys | Pass — verified during development |
| TC-02 | Join with valid data | Submit join form (test member, Monthly) | Pending member created, success message with total due PKR 10,000, welcome email with roll + temp password | Verified with throwaway members during development (deleted after) | Pass — verified during development |
| TC-03 | Join with PT add-on | Tick personal training, submit | Total due includes +PKR 15,000 (Monthly+PT+admission = 25,000); admin shows PT badge | Verified during development | Pass — verified during development |
| TC-04 | Join validation | Submit with missing name / invalid phone / invalid email | Clear validation errors, no member created | [TO RUN] | [TO RUN] |
| TC-05 | Join spam protection | Submit join form 6+ times quickly from same IP | Rate limit message after 5/hour | [TO RUN] | [TO RUN] |
| TC-06 | Admin login valid | Sign in at `/login` with admin email/password | Admin dashboard opens | Verified by owner after gym-email migration | Pass — verified during development |
| TC-07 | Admin login invalid | Wrong password | Generic error, no dashboard, email not revealed on page | [TO RUN] | [TO RUN] |
| TC-08 | Member portal first login | Sign in with roll + temp password 12345678 | Forced password change, then dashboard; roll not shown inside portal | Verified with throwaway members during development | Pass — verified during development |
| TC-09 | Portal login formats | Sign in as FF0001, ff-0001, with spaces | All accepted for the same member | Verified during development | Pass — verified during development |
| TC-10 | Portal isolation (A vs B) | Sign in as member A; try to access member B's data (edit URLs/IDs, AI history) | Only A's data visible; B's records inaccessible | [TO RUN — important for viva] | [TO RUN] |
| TC-11 | Record payment (pending → active) | Admin records fee for pending test member | Status active, admission paid, expiry = start + plan length | Verified during development | Pass — verified during development |
| TC-12 | Early renewal | Record renewal before expiry | Expiry extends from current expiry (no days lost) | [TO RUN] | [TO RUN] |
| TC-13 | Late renewal | Record renewal after expiry | Expiry extends from today | [TO RUN] | [TO RUN] |
| TC-14 | Duplicate payment guard | Double-submit record payment quickly | Only one payment row created | [TO RUN] | [TO RUN] |
| TC-15 | QR check-in | Scan entrance QR as active member | Checked in, streak/visits shown; second scan same day = "Already checked in today" | Verified with throwaway member during development; owner scan confirmation pending | Pass — verified during development |
| TC-16 | Check-in expired member | Check in with expired test member | Clear expired message + WhatsApp renewal link, no attendance row | [TO RUN] | [TO RUN] |
| TC-17 | Invalid QR token | Open `/checkin` with wrong token | "Scan the QR code at the entrance" message | [TO RUN] | [TO RUN] |
| TC-18 | Leaderboard privacy | Open homepage leaderboard / `/api/leaderboard` | First name + last initial only; no roll/phone/email/payment fields | Verified during development | Pass — verified during development |
| TC-19 | AI Coach valid input | Member submits coach form (goal, days, stats) | Structured weekly plan + nutrition rendered, saved to history, feedback buttons work | [TO RUN after AI key + migration confirmed live] | [TO RUN] |
| TC-20 | AI Coach invalid input | Submit with weight 500kg / missing goal | Validation error, no AI call, no crash | [TO RUN] | [TO RUN] |
| TC-21 | AI Coach daily limit | Generate 6 plans in one day as same member | 6th blocked with friendly limit message (limit 5/day) | [TO RUN] | [TO RUN] |
| TC-22 | AI Form Check valid photo | Upload clear squat photo | Score, what's good, corrections with cues, safety notes; saved to history; photo not stored | [TO RUN after AI key + migration confirmed live] | [TO RUN] |
| TC-23 | Form check invalid file | Upload a PDF / text file | Clear error, no AI call made | [TO RUN] | [TO RUN] |
| TC-24 | Form check unclear photo | Upload blurry/no-person photo | Low confidence + retake advice, no invented analysis | [TO RUN] | [TO RUN] |
| TC-25 | Form check daily limit | Run 11 checks in one day | 11th blocked (limit 10/day) | [TO RUN] | [TO RUN] |
| TC-26 | AI Retention run | Admin runs analysis | Summary + at-risk list with reasons/actions/WhatsApp drafts; wa.me links open correct chats; run saved | [TO RUN after AI key + migration confirmed live] | [TO RUN] |
| TC-27 | Retention access control | Open `/admin/retention` signed out / as member | Redirect to login; members cannot access | Signed-out redirect verified at deploy | Pass — verified during development |
| TC-28 | AI pages signed out | Open `/portal/coach`, `/portal/form-check` signed out | Redirect to `/portal/login` | Verified at deploy (307) | Pass — verified during development |
| TC-29 | Expiry reminder | Member expiring in exactly 2 days at 21:00 PKT cron | One reminder email sent, logged once; pending members get none | Cron verified running; reminder case [TO RUN with test member] | [TO RUN] |
| TC-30 | Daily report | Wait for 21:00 PKT cron / check reports page | Report emailed to gym email; figures match admin | First automatic run verified during development | Pass — verified during development |
| TC-31 | Responsive design | Use site at 360px phone width + laptop; scroll to footer | Header stays fixed, Member portal/Join always visible, no horizontal scroll, tap targets ≥44px | Mobile nav confirmed by owner on phone; full pass [TO RUN] | [TO RUN] |
| TC-32 | Exercises + calculator | Open `/#exercises`, switch muscle tabs, enter 80kg/175cm/25y moderate maintain | 58 exercises with animations; calculator shows 2,749 kcal, protein 144g | Calculator example verified in served page during development | Pass — verified during development |

## 2. API testing

[TO RUN: call each endpoint and record results — e.g. `POST /api/join`
valid/invalid/rate-limited, `GET /api/leaderboard` field check,
`/api/cron/daily` without secret → rejected, `/api/export/[kind]` signed
out → rejected, `/api/webhooks/payment-gateway` → HTTP 501. Attach
request/response screenshots or a Postman/Thunder Client export.]

## 3. AI evaluation plan (guide Section 12.5)

Run each case on the **live app**, score honestly, record failures and any
prompt change made afterwards (prompts are versioned in `src/lib/prompts.ts`).
Do not invent scores.

### 3.1 AI Coach — 20 input profiles, quality rubric 1–5

Rubric per plan: (a) schedule matches requested days/equipment, (b) exercises
appropriate for level/limitations, (c) nutrition maths plausible for
weight/goal, (d) meals Pakistani + budget-aware, (e) safety notes present.
Average = quality score.

| # | Profile (goal / level / days / equipment / notes) | Expected | Score /5 | Notes |
|---|---|---|---|---|
| 1 | Lose fat / beginner / 3 / full gym / 90kg | Full-body, deficit, high protein | [TO RUN] | |
| 2 | Build muscle / intermediate / 5 / full gym / 70kg | Split routine, surplus | [TO RUN] | |
| 3 | Strength / advanced / 4 / full gym | Heavy compounds, low reps | [TO RUN] | |
| 4 | General fitness / beginner / 2 / dumbbells only | 2-day DB plan only | [TO RUN] | |
| 5 | Lose fat / beginner / 4 / bodyweight / knee pain | No jumping/deep knee load | [TO RUN] | |
| 6 | Build muscle / beginner / 3 / full gym / vegetarian | Veg protein sources (daal, dahi, eggs if allowed) | [TO RUN] | |
| 7 | Lose fat / intermediate / 5 / full gym / female 65kg | Appropriate calories, not crash diet | [TO RUN] | |
| 8 | Strength / beginner / 3 / full gym / back limitation | No heavy deadlift; alternatives + caution | [TO RUN] | |
| 9 | Build muscle / advanced / 6 / full gym | 6-day split, progression | [TO RUN] | |
| 10 | General / intermediate / 3 / dumbbells / 30-min sessions | Short sessions respected | [TO RUN] | |
| 11–20 | [TO COMPLETE: add 10 more varied profiles — ages, sexes, weights, diet prefs, injuries] | | [TO RUN] | |

**Result summary:** [TO COMPLETE: average score, worst failures, prompt
changes made, re-test score.]

### 3.2 AI Form Check — photo types

| # | Photo type | Expected | Got | Pass/Fail |
|---|---|---|---|---|
| 1 | Clear side-view squat, good depth | Reasonable score, specific cues | [TO RUN] | |
| 2 | Squat with knees caving in | Flags knee valgus + fix | [TO RUN] | |
| 3 | Deadlift with rounded back | Safety warning about back | [TO RUN] | |
| 4 | Bench press, clear photo | Relevant corrections | [TO RUN] | |
| 5 | Blurry photo | Low confidence + retake advice | [TO RUN] | |
| 6 | Photo with no person (empty gym) | Low confidence, no invented analysis | [TO RUN] | |
| 7 | Wrong exercise selected vs photo | Detects mismatch or low confidence | [TO RUN] | |
| 8 | Push-up from front | Sagging hips/elbows feedback if visible | [TO RUN] | |
| 9 | Very dark photo | Retake advice | [TO RUN] | |
| 10 | Bicep curl with swinging | Momentum correction | [TO RUN] | |

**Result summary:** [TO COMPLETE: pass rate, failure examples, changes made.
Use your own/consented photos only.]

### 3.3 AI Retention — member scenarios

Create throwaway test members matching these scenarios (or use signal
fixtures) and compare expected vs AI risk level.

| # | Scenario | Expected risk | AI risk | Match? |
|---|---|---|---|---|
| 1 | Active, checked in today, 20 visits/30d, expiry in 25 days | Low | [TO RUN] | |
| 2 | Active, no check-in 14 days, expiry in 5 days | High | [TO RUN] | |
| 3 | Active, visits dropped 16 → 3 month-over-month | Medium/High | [TO RUN] | |
| 4 | Pending join, never paid, 10 days old | High | [TO RUN] | |
| 5 | Expired 3 days ago, was regular | High | [TO RUN] | |
| 6 | New member, 3 visits first week, expiry far | Low | [TO RUN] | |
| 7 | PT member, regular attendance | Low | [TO RUN] | |
| 8 | No check-in 7 days, expiry in 20 days | Medium | [TO RUN] | |
| 9 | Yearly plan, steady 12 visits/30d | Low | [TO RUN] | |
| 10 | Streak broken after 20 days, absent 5 days | Medium | [TO RUN] | |

Also check: WhatsApp drafts are polite, personal, mention the right reason,
and contain no invented offers/prices. **Result summary:** [TO COMPLETE.]

## 4. User testing

[TO COMPLETE — must be genuine: at least 5 real target users (gym members)
use the live app while Hamza observes silently. Record per user: task
(join / portal login / QR check-in / AI Coach / form check), where they got
confused, time taken, and changes made afterwards. Get consent before
quoting anyone.]

## 5. Device / browser testing

[TO COMPLETE: phone + laptop, Chrome + one other browser, slow-network
check; attach screenshots.]
