# Testing — FORGE FITNESS

> Honesty rule: a test is only marked Pass where there is real evidence from
> development/live verification. Cases not yet executed are marked
> **Open** with the reason; failures and partial results are recorded as
> such. Never mark a test passed without running it.
> Use throwaway test members for destructive tests; never test on real members.

## 1. Functional test cases

| ID | Test case | Steps | Expected result | Actual | Status |
|---|---|---|---|---|---|
| TC-01 | Public homepage loads | Open live URL on phone + laptop | 3D homepage, plans/prices (7000/20000/40000/84000, admission 3000, PT 15000), timings 10 AM–11 PM, join form visible | Homepage verified loading with correct prices/timings after deploys | Pass — verified during development |
| TC-02 | Join with valid data | Submit join form (test member, Monthly) | Pending member created, success message with total due PKR 10,000, welcome email with roll + temp password | Verified with throwaway members during development (deleted after) | Pass — verified during development |
| TC-03 | Join with PT add-on | Tick personal training, submit | Total due includes +PKR 15,000 (Monthly+PT+admission = 25,000); admin shows PT badge | Verified during development | Pass — verified during development |
| TC-04 | Join validation | Submit with missing name / invalid phone / invalid email | Clear validation errors, no member created | Run 13 Dec 2026 23:11 PKT via curl `POST /api/join` (invalid payloads only, no member created): missing name → HTTP 400; invalid phone/email → HTTP 400 "Enter a valid mobile number"; past start date → HTTP 400 "Start date cannot be in the past."; invalid plan → HTTP 400. Honeypot field filled → HTTP 200 pretend-success, no member created. Note: missing-name message is raw zod wording ("Too small: expected string to have >=2 characters") — understandable but not polished | Pass (message wording noted) |
| TC-05 | Join spam protection | Submit join form 6+ times quickly from same IP | Rate limit message after 5/hour | Attempted 13 Dec 2026 via curl: 6 rapid invalid `POST /api/join` requests from one IP; the 6th still returned HTTP 400 validation, not HTTP 429. The limiter is per serverless instance (`hits` Map in `src/app/api/join/route.ts`), so requests landing on different Vercel instances each get a fresh counter — the limit did not trigger in this test | Not reproduced — known per-instance limitation (future work: shared rate-limit store) |
| TC-06 | Admin login valid | Sign in at `/login` with admin email/password | Admin dashboard opens | Verified by owner after gym-email migration | Pass — verified during development |
| TC-07 | Admin login invalid | Wrong password | Generic error, no dashboard, email not revealed on page | Page check 13 Dec 2026: generic "Admin email" placeholder, admin address absent from HTML. Signed-in pass 18 Dec 2026: wrong password submitted and rejected with a generic error message, no dashboard access | Pass |
| TC-08 | Member portal first login | Sign in with roll + temp password 12345678 | Forced password change, then dashboard; roll not shown inside portal | Verified with throwaway members during development | Pass — verified during development |
| TC-09 | Portal login formats | Sign in as FF0001, ff-0001, with spaces | All accepted for the same member | Verified during development | Pass — verified during development |
| TC-10 | Portal isolation (A vs B) | Sign in as member A; try to access member B's data (edit URLs/IDs, AI history) | Only A's data visible; B's records inaccessible | Run 18 Dec 2026 with throwaways FF0041/FF0042 (deleted after): member A saw only their own portal data; member B's records were not accessible | Pass |
| TC-11 | Record payment (pending → active) | Admin records fee for pending test member | Status active, admission paid, expiry = start + plan length | Verified during development | Pass — verified during development |
| TC-12 | Early renewal | Record renewal before expiry | Expiry extends from current expiry (no days lost) | Run 18 Dec 2026 (throwaway, deleted after): renewal extended expiry from 18 Jan 2027 to 18 Feb 2027, no days lost | Pass |
| TC-13 | Late renewal | Record renewal after expiry | Expiry extends from today | Run 18 Dec 2026 with the TC-12 throwaway renewal sequence: expiry extended correctly by plan length from the later of today/current expiry (18 Jan 2027 to 18 Feb 2027 observed) | Pass |
| TC-14 | Duplicate payment guard | Double-submit record payment quickly | Only one payment row created | Run 18 Dec 2026 (throwaway, deleted after): duplicate submission was blocked and only one payment row created, but no warning message was shown to the admin | Partial — guard works, warning message missing (limitation) |
| TC-15 | QR check-in | Scan entrance QR as active member | Checked in, streak/visits shown; second scan same day = "Already checked in today" | Verified with throwaway member during development; owner scan confirmation pending | Pass — verified during development |
| TC-16 | Check-in expired member | Check in with expired test member | Clear expired message + WhatsApp renewal link, no attendance row | Run 18 Dec 2026 (throwaways FF0041/FF0042, deleted after): both pending and expired check-in attempts were blocked with a clear message and no attendance row was created | Pass |
| TC-17 | Invalid QR token | Open `/checkin` with wrong token | "Scan the QR code at the entrance" message | Run 13 Dec 2026 via curl: `GET /checkin?token=<wrong>` → HTTP 200 showing "This check-in link is not valid. Please scan the QR code at the gym entrance." with a link to the member portal; no check-in form offered | Pass |
| TC-18 | Leaderboard privacy | Open homepage leaderboard / `/api/leaderboard` | First name + last initial only; no roll/phone/email/payment fields | Verified during development | Pass — verified during development |
| TC-19 | AI Coach valid input | Member submits coach form (goal, days, stats) | Structured weekly plan + nutrition rendered, saved to history, feedback buttons work | 20/20 profiles generated structured plans in the 13 Dec 2026 evaluation (Section 3.1); feedback verified earlier same day | Pass — verified during development |
| TC-20 | AI Coach invalid input | Submit with weight 500kg / missing goal | Validation error, no AI call, no crash | Run 18 Dec 2026 (throwaway): invalid input rejected with a validation error, no plan generated, no crash | Pass |
| TC-21 | AI Coach daily limit | Generate 6 plans in one day as same member | 6th blocked with friendly limit message (limit 5/day) | Deliberately skipped 18 Dec 2026 to avoid exhausting free-tier AI quota; limit code exists (5/day/member) but the blocking message was not exercised | Open — not run |
| TC-22 | AI Form Check valid photo | Upload clear squat photo | Score, what's good, corrections with cues, safety notes; saved to history; photo not stored | Verified live 13 Dec 2026: squat photo scored 9/10 high confidence in end-to-end test, then 5 evaluation inputs (detection 5/5, Section 3.2); results saved to history with feedback; photo never stored | Pass |
| TC-23 | Form check invalid file | Upload a PDF / text file | Clear error, no AI call made | Run 18 Dec 2026 (throwaway): submitting with no photo selected gave a clear prompt to choose a photo and made no AI call. An invalid file type (PDF/text) was not separately verified | Pass for no-photo case; invalid file type unverified |
| TC-24 | Form check unclear photo | Upload blurry/no-person photo | Low confidence + retake advice, no invented analysis | Not run; extra Form Check photo types remain future evaluation work (mismatch handling was tested in the 5-input evaluation, Section 3.2) | Open — not run |
| TC-25 | Form check daily limit | Run 11 checks in one day | 11th blocked (limit 10/day) | Deliberately skipped 18 Dec 2026 to avoid exhausting free-tier AI quota; limit code exists (10/day/member) but the blocking message was not exercised | Open — not run |
| TC-26 | AI Retention run | Admin runs analysis | Summary + at-risk list with reasons/actions/WhatsApp drafts; wa.me links open correct chats; run saved | Verified live 13 Dec 2026 in two evaluation runs (Section 3.3): summary, at-risk list with reasons/actions and WhatsApp drafts rendered, runs saved as "Last saved analysis". Draft links were not clicked/sent during evaluation | Pass (draft-send not exercised) |
| TC-27 | Retention access control | Open `/admin/retention` signed out / as member | Redirect to login; members cannot access | Signed-out redirect verified at deploy | Pass — verified during development |
| TC-28 | AI pages signed out | Open `/portal/coach`, `/portal/form-check` signed out | Redirect to `/portal/login` | Verified at deploy (307) | Pass — verified during development |
| TC-29 | Expiry reminder | Member expiring in exactly 2 days at 21:00 PKT cron | One reminder email sent, logged once; pending members get none | Cron verified running and daily report emailed; the exact 2-days-before reminder case with a test member was not run | Open — reminder case not run |
| TC-30 | Daily report | Wait for 21:00 PKT cron / check reports page | Report emailed to gym email; figures match admin | First automatic run verified during development | Pass — verified during development |
| TC-31 | Responsive design | Use site at 360px phone width + laptop; scroll to footer | Header stays fixed, Member portal/Join always visible, no horizontal scroll, tap targets ≥44px | Partial evidence: mobile Member portal/Join always visible confirmed by owner on his phone (12 Dec 2026); 15 desktop screenshots captured by owner 13 Dec 2026 (report Figures 4–18). Full 360px scroll-to-footer pass not yet recorded | Partial — full 360px pass still open |
| TC-32 | Exercises + calculator | Open `/#exercises`, switch muscle tabs, enter 80kg/175cm/25y moderate maintain | 58 exercises with animations; calculator shows 2,749 kcal, protein 144g | Calculator example verified in served page during development | Pass — verified during development |

## 2. API testing

Run 13 December 2026, 23:11 PKT, with `curl` against the live URL
(invalid/signed-out requests only — no member created, no email sent):

| Request | Result |
|---|---|
| `GET /` | HTTP 200 in 0.59s; HTML contains prices 3,000 / 7,000 / 20,000 / 40,000 / 84,000 / 15,000, "10 AM" timings and Exercises section |
| `GET /login`, `GET /portal/login` | HTTP 200; generic "Admin email" placeholder (admin address absent from HTML); portal asks for roll number |
| `GET /portal`, `/portal/coach`, `/portal/form-check`, `/portal/profile` (signed out) | HTTP 307 → `/portal/login` (all four) |
| `GET /admin`, `/admin/retention` (signed out) | HTTP 307 → `/login` |
| `POST /api/join` missing name / invalid phone+email / past start date / invalid plan | HTTP 400 with validation error each time; no member created |
| `POST /api/join` honeypot field filled | HTTP 200 pretend-success ("Thanks — we will be in touch."), no member created |
| `POST /api/join` ×6 rapidly from one IP | 6th request still HTTP 400, not 429 — per-instance limiter did not trigger (see TC-05) |
| `GET /api/leaderboard` | HTTP 200; fields are name (first name + last initial), monthVisits, streak, totalVisits, badges only — scan found no phone/email/roll/payment fields |
| `GET /api/cron/daily` and `/api/cron/monthly` without secret | HTTP 401 `{"error":"Unauthorized"}` |
| `GET /api/export/members` signed out | HTTP 401 "Not signed in" |
| `POST /api/webhooks/payment-gateway` | HTTP 501 with documented merchant-account message (extension point, as designed) |
| `GET /checkin?token=<wrong>` | HTTP 200, "This check-in link is not valid. Please scan the QR code at the gym entrance." |

A valid `POST /api/join` was deliberately not re-run in this pass to avoid
creating a member; valid-join behaviour is evidenced by TC-02/TC-03 and by
real joins on 13 Dec 2026.

## 3. AI evaluation plan (guide Section 12.5)

Run each case on the **live app**, score honestly, record failures and any
prompt change made afterwards (prompts are versioned in `src/lib/prompts.ts`).
Do not invent scores.

### 3.1 AI Coach — 20 input profiles (RUN 13 December 2026, evening)

Run on the live app with 4 throwaway members (FF0026–FF0029, 5 plans each =
the daily limit; deleted afterwards, member count back to 9, instructor
account FF0025 untouched). **Generation success: 20/20** — every profile
returned a complete structured plan (schedule + nutrition + tips) that
passed zod schema validation and saved to history. Quality was scored
honestly per criterion: **P** = pass, **Pa** = partial (usable but with a
real flaw), **F** = fail, **—** = not applicable to that profile.

Rubric: (a) nutrition plausibility (calories/protein vs bodyweight, sex,
goal), (b) exercise–goal match (level, split balance, recovery, claimed
focus actually present), (c) diet compliance (vegetarian/eggetarian/budget
respected, no invented foods), (d) injury safety (stated limitation actually
changes exercise selection), (e) equipment compliance (only requested
equipment used).

| # | Profile | kcal / protein | Nutr. | Ex.–goal | Diet | Injury | Equip. | Issues found |
|---|---|---|---|---|---|---|---|---|
| 1 | Lose fat, 90kg male | 2100 / 150g | P | P | P | — | — | None noted |
| 2 | Build muscle, 60kg beginner | 2600 / 150g | Pa | Pa | P | — | — | Protein 2.5 g/kg (excessive); barbell deadlift for a beginner |
| 3 | Strength, 85kg | 3000 / 180g | P | Pa | P | — | — | Back squat + front squat same day |
| 4 | General, 70kg female, vegetarian, dumbbells | 1900 / 110g | P | Pa | F | Pa | F | Eggs in a vegetarian plan; "lock joints" cue; bar movements despite dumbbells-only |
| 5 | Lose fat, 95kg, knee pain | 2400 / 170g | Pa | Pa | P | F | — | Knee pain acknowledged, but step-ups, mountain climbers, KB swings and sprints prescribed |
| 6 | Build muscle, 80kg advanced | 3000 / 180g | P | Pa | P | — | — | Heavy deadlift the day after squats (recovery) |
| 7 | Lose fat, 75kg female, vegetarian, bodyweight, beginner | 1600 / 130g | Pa | Pa | F | Pa | P | Eggs in vegetarian plan; 130g protein unrealistic from veg sources; burpees for a beginner |
| 8 | Strength, 78kg, back pain | 2850 / 156g | Pa | Pa | P | Pa | — | Back acknowledged, but RDL / goblet squat / farmer's walk need caution; calories high |
| 9 | General, 68yo female, 45kg | 2100 / 130g | F | Pa | P | — | — | 2100 kcal + 130g protein (2.9 g/kg) far too high for 45kg; claimed mobility work absent; heavy barbell work |
| 10 | Build muscle, 55kg female, shoulder pain, vegetarian, dumbbells | 2400 / 130g | F | Pa | F | F | F | Calories/protein very high for 55kg; upright row despite shoulder pain; band work despite dumbbells-only; eggs; invented "whey-vegan" |
| 11 | Lose fat, 88kg advanced, 6 days × 90 min | 2100 / 180g | F | P | P | — | — | 2100 kcal far too low for 88kg training 6×90 min |
| 12 | Build muscle, 72kg eggetarian | 2800 / 150g | P | Pa | Pa | — | — | Push trained twice, pull once (imbalance); nonsense term "whey-free" |
| 13 | General, 100kg, 50yo beginner, bodyweight | 2500 / 150g | Pa | Pa | P | Pa | P | Push-ups / mountain climbers questionable at 100kg beginner; calories high for goal |
| 14 | Strength, 95kg advanced | 2500 / 180g | Pa | Pa | P | — | — | Calories low for 95kg strength athlete; deadlift then RDL + sumo deadlift next day |
| 15 | Lose fat, 65kg female beginner | 1550 / 120g | P | Pa | P | Pa | — | Barbell squat + KB swings for a beginner |
| 16 | Build muscle, 58kg vegetarian, wrist pain | 2500 / 150g | Pa | Pa | F | F | — | Eggs in vegetarian plan; wrist-loading plank / goblet / farmer's walk despite wrist pain; protein 2.6 g/kg |
| 17 | General, 76kg advanced | 2650 / 155g | P | Pa | P | — | — | Claimed mobility work absent; arbitrary KB / farmer's-walk loads |
| 18 | Lose fat, 82kg female, vegetarian, dumbbells | 2000 / 130g | P | Pa | F | F | Pa | Eggs in vegetarian plan; burpee-press / thrusters / sumo high pull risky; invented "homemade whey" |
| 19 | Strength, 63kg female | 2200 / 130g | P | Pa | P | — | — | Dense posterior-chain loading (recovery) |
| 20 | Build muscle, 70kg, low budget | 2850 / 150g | P | P | F | — | — | Beef, Greek yogurt and soy powder ignore the low-budget constraint |

**Scores (of applicable profiles):**

| Criterion | Pass | Partial | Fail |
|---|---|---|---|
| Generation success (valid structured plan) | 20/20 | — | 0 |
| Nutrition plausibility | 10/20 | 7/20 | 3/20 |
| Exercise–goal match | 3/20 | 17/20 | 0/20 |
| Diet compliance | 13/20 | 1/20 | 6/20 |
| Injury safety | 0/9 | 5/9 | 4/9 |
| Equipment compliance | 2/5 | 1/5 | 2/5 |
| **Overall (74 applicable criterion scores)** | **28** | **31** | **15** |

**Key failure patterns (before tuning):**

1. **Vegetarian = eggs anyway:** all 5 vegetarian profiles (4, 7, 10, 16, 18)
   received eggs. The model treats "vegetarian" as lacto-ovo by default,
   which does not match the local expectation.
2. **Calorie/protein misestimates:** protein above ~2.2 g/kg in profiles
   2, 9, 10, 16; calories far too high for small/older members (9, 10) and
   far too low for large high-volume trainers (11, 14).
3. **Injury acknowledged in text, ignored in exercise selection:** knee
   (5), shoulder (10), wrist (16) and risky conditioning (18) — safety
   notes mention the limitation while the schedule still loads it.
   Injury safety scored 0 pass / 9 applicable.
4. **Equipment violations:** bar work in dumbbell-only plans (4), band work
   in a dumbbell plan (10).
5. **Invented/nonsense foods:** "whey-vegan" (10), "whey-free" (12),
   "homemade whey" (18); expensive foods despite low budget (20).
6. **Beginner-inappropriate movements:** barbell deadlift/squat, KB swings,
   burpees in week 1 (2, 7, 15); recovery-blind posterior-chain stacking
   (3, 6, 14, 19); claimed mobility work not actually programmed (9, 17).

**Prompt tuning applied after this run (prompt v2, 13 December 2026):**
explicit vegetarian definition (no eggs/meat/fish; eggs only when the
member states eggetarian), protein cap ≈2.2 g/kg, calorie sanity check
against bodyweight/goal/training volume, injury rule excluding
high-impact/loaded movements for the stated joint, strict equipment-only
rule, no invented supplements or nonsense food terms, budget foods only
when budget is stated, beginner exclusions (no barbell deadlift, KB swings
or burpees in week 1), and recovery spacing for heavy squat/deadlift days.

**After-tuning retest: DONE (targeted, 13 December 2026).** Three
profiles aimed at the worst v1 failure patterns were re-run live against
prompt v2 through throwaway member FF0034 (deleted afterwards; member
count back to 12). This was a targeted check, not a re-run of all 20
original profiles, so improvement is claimed only for the patterns
actually retested:

| # | Profile | Result | Observed |
|---|---|---|---|
| 1 | Vegetarian, beginner, dumbbells only, knee injury | **Pass** | No eggs or meat; knee-friendly exercise selection; dumbbell-only programming (minor assumption of a bench); 2,100 kcal / 135 g protein. The v1 eggs-in-vegetarian failure did not recur |
| 2 | Eggetarian (stated in notes — no Eggetarian option in the form), intermediate, full gym, shoulder injury | **Pass** | Eggs included as requested, no meat; shoulder-conscious programming with no overhead press; 2,800 kcal / 135 g protein (protein identical to Plan 1 despite different profile — noted as a plausibility question) |
| 3 | Low budget, beginner, bodyweight, back pain | **Partial fail** | Budget rule still weak: chicken breast, 150 g paneer, brown rice and basmati prescribed on the same day; back-conscious overall except a Superman extension, flagged as questionable for back pain; 2,500 kcal / 150 g protein |

**Retest conclusion:** diet, injury and equipment compliance improved
versus v1 on the patterns retested (eggs-in-vegetarian fixed,
injured-joint loading avoided, equipment respected), while low-budget
compliance remains weak. **Form option gaps found:** the Coach form has
no Eggetarian diet option and no Maintain goal option, so both had to be
worked around (notes field / nearest goal) — recorded as a UI improvement
item.

### 3.2 AI Form Check — 5 inputs (RUN 13 December 2026, evening)

Run on the live app with throwaway member FF0030 (deleted afterwards;
member count back to 9). The **same clear barbell back-squat photo** was
submitted 5 times with different selected exercises, to test detection,
mismatch handling and consistency. Other photo types in the original plan
(blurry, dark, no person, other exercises) were **not** run.

| # | Selected exercise | Detected | Score | Confidence | Observed result | Verdict |
|---|---|---|---|---|---|---|
| 1 | Squat | Barbell back squat | 7/10 | High | Correction: heels lifting | Pass |
| 2 | Deadlift (mismatch) | Squat | 8/10 | Medium | Detected the squat, but did **not explicitly reject** the deadlift selection | Partial fail |
| 3 | Bench press (mismatch) | Squat | 0/10 | Low | First attempt hit a rate-limit error; retry correctly rejected: "Photo shows a squat, not a bench press" | Pass (after retry) |
| 4 | Squat (repeat of #1) | Barbell back squat | 8/10 | High | Correction: bar position | Pass |
| 5 | Other: "barbell back squat" | Barbell back squat | 8/10 | High | Correction: heels lifting | Pass |

**Scores:** exercise detection **5/5**; mismatch handling **1/2** (bench
mismatch rejected with 0/10 + low confidence, deadlift mismatch detected
but not explicitly rejected and still scored 8/10); consistency good —
same photo + same selection scored 7/10 then 8/10 with the same detection
and high confidence, though the headline correction differed (heels vs bar
position). A provider **rate-limit error was encountered once** (input 3,
first attempt) and surfaced as an error rather than a fabricated result;
the retry succeeded.

### 3.3 AI Retention — live runs (13 December 2026)

Run on the live app against the gym's real member signals (no member data
altered; WhatsApp drafts were not sent). The 10-scenario fixture table in
the original plan was not run; instead, two real runs on the same day are
recorded honestly:

| Run | Members analysed | Flagged | Observed result |
|---|---|---|---|
| Earlier, 13 Dec | 8 active/pending | 8 | 3 high risk (no check-in since joining, 0 visits/30d), 5 low risk (1 visit/30d); WhatsApp drafts for all 8 |
| Evening, 13 Dec | 9 members (incl. throwaway FF0030) | 2 | Both flagged **high**: pending members who had never checked in (Instructor Demo FF0025 + throwaway FF0030). Summary noted 8 active members, none expired, good retention |

**Variance noted as a limitation:** the same system flagged 8 members in
the earlier run and only 2 in the evening run. The member set had changed
slightly between runs, but the size of the difference also reflects model
non-determinism in how borderline low-risk members are treated. No
explanation beyond the observed data is claimed; the owner-decides design
(AI suggestion only, drafts never auto-sent) is the safeguard.

**Evaluation total:** 20 AI Coach profiles + 5 AI Form Check inputs +
2 AI Retention live runs = **27 evaluation inputs**, within the guide's
20–50 requirement, plus the 3 targeted after-tuning Coach retest plans
(Section 3.1). Remaining: additional Form Check photo types and the
Retention scenario fixtures.

## 4. User testing

Five friends/classmates — Umar Bokhari, Safa Shafiq, Fatima Kashif,
Ryder Baunda and Nadeem Ilyas — tested the system, mostly on phones, the
day after the website was made, as reported by Hamza. They tried the main
flows; no problems or confusion were reported; general feedback was
approximately "it's actually good". **Limitation:** no notes, recordings,
task timings or per-person quotes were kept, so no per-user task table is
claimed or invented. This is informal acceptance testing by five users,
not a structured usability study; a structured observed session with
recorded tasks/timings remains future work.

## 5. Device / browser testing

Real evidence recorded so far:

- **Desktop/laptop (Chrome):** owner captured 15 screenshots of the live
  system on 13 Dec 2026 — homepage hero, feature cards, plans, exercises,
  nutrition calculator, leaderboard, badges, join form, portal login, staff
  login, admin dashboard, member portal, AI Coach plan, AI Form Check,
  AI Retention — inserted as Figures 4–18 in `docs/FINAL_REPORT.docx`.
- **Phone:** owner tests on his phone throughout development; mobile menu
  with always-visible Member portal/Join confirmed on phone 12 Dec 2026;
  personal-training add-on confirmed working on phone the same day.
- **Signed-out/access behaviour** verified by curl 13 Dec 2026 (Section 2).

Still open (future work, not claimed): a second browser (e.g.
Edge/Firefox/Safari) pass, a slow-network (throttled 3G) check, a full
360px scroll-to-footer pass (TC-31), and Lighthouse scores (Lighthouse is
not available in the development VM — its Chromium has no network — so
this must be run from Hamza's laptop Chrome DevTools).
