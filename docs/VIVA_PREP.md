# Viva Preparation — FORGE FITNESS

Short, honest answer outlines. Point to the exact file/function when asked
"show me". Do not claim results that are still [TO COMPLETE] in
`docs/TEST_CASES.md` — say what was measured and what is planned.

## Core questions (guide 16.4)

**Walk me through what happens, from click to database, when a user uses
your main AI feature.**
AI Coach: member submits form on `/portal/coach` → server action
`generateCoachPlan` (`src/app/portal/coach/actions.ts`) checks member auth
(`requireMember()`), zod-validates input (`CoachInput` in
`src/lib/ai-features.ts`), checks daily limit (5/day, count in `ai_plans`),
prepares context (plan, PT flag, attendance streak/visits, previous plan),
calls `askModelForJSON(COACH_PROMPT, …)` in `src/lib/ai.ts` (Groq REST,
text model `openai/gpt-oss-120b`, JSON mode), zod-verifies output (`CoachPlan` schema, one stricter retry),
saves inputs+plan+model to `ai_plans`, renders schedule/nutrition UI with
feedback buttons.

**Show me where you validate input and where you check data belongs to the
logged-in user.**
Input: zod schemas in `src/lib/ai-features.ts` (AI), `src/app/api/join/route.ts`
(join), server actions. Ownership: `requireMember()` in `src/lib/portal.ts`
loads the member by `auth_user_id` server-side — the browser never supplies
a member ID; AI history queries filter by that member ID; Supabase RLS
own-row policies (`supabase/migrations/20261212000002…`, `…000008…`) are the
second layer. Admin: `requireStaff(role)` in `src/lib/auth.ts`.

**What happens if the AI returns invalid output or the API is down?**
`src/lib/ai.ts` throws typed errors (`AiNotConfigured`, `AiRequestFailed`);
invalid JSON is retried once with a stricter instruction, then a friendly
error is shown and nothing bogus is stored. Timeout 45s (AbortController);
HTTP 429 → "busy, try again" message. Missing API key → "being set up"
message; the rest of the gym system keeps working (graceful degradation).

**How accurate is your AI feature? How did you measure that?**
Honest answer with real numbers: evaluation run live on 13 Dec 2026
(`docs/TEST_CASES.md` Section 3) — 20 Coach profiles generated 20/20
valid structured plans, but quality scoring was 28 pass / 31 partial /
15 fail across 74 applicable criteria; Form Check detection 5/5,
mismatch handling 1/2; Retention flagged 8 members in one run and 2 in
another the same day. One failure found and fixed in prompt v2: eggs
appeared in all 5 vegetarian plans, so the prompt now defines vegetarian
as no eggs/meat/fish (eggs only if eggetarian is stated) — plus a protein
cap, injury-joint exclusions, strict equipment-only and no invented
foods. A targeted after-tuning retest was run live on 13 Dec 2026
(3 plans, throwaway member deleted after): vegetarian plan passed (no
eggs/meat, knee-friendly, dumbbells only), eggetarian plan passed (eggs
allowed via diet notes, no meat, shoulder-conscious), low-budget plan
partially failed (chicken breast + 150 g paneer + brown rice/basmati in
one day is not low budget). So claim the diet/injury/equipment fixes are
supported by that targeted retest — not a re-run of all 20 profiles —
and state honestly that low-budget adherence is still weak. In-app
feedback buttons also store per-result quality.

**Why this database / model / library?**
Supabase Postgres: free tier, Auth + RLS built in, Singapore region near
Lahore, SQL migrations versioned in repo. Groq `openai/gpt-oss-120b`: free
tier, fast, JSON mode; vision via `qwen/qwen3.8-27b`. zod:
one schema validates forms, API input and AI output. Next.js Path A per
guide: one deployment on Vercel, server actions keep secrets server-side.

**Change this small thing and deploy it now.**
Know the flow: edit code → `npm run typecheck`/`npm run build` → commit →
push (Vercel auto-deploys) → verify live URL. [TO COMPLETE: practise once
with a tiny text change before the viva.]

**Which parts did you write with AI tools, and can you explain them?**
Declare honestly (see README AI-tool declaration): an AI coding assistant
helped build/debug/deploy; Hamza directed requirements, tested on his phone,
and operates the live gym system. Be able to explain any file below.

## Project-specific questions

**Why is this not just a ChatGPT wrapper? (ChatGPT test / remove-the-AI test)**
The AI works from stored gym data: attendance streak/visits and previous
plans personalise the coach; retention signals are computed from real
check-ins; results, history and feedback are stored per member; form check
is vision + structured cues inside the member workflow. Remove AI and the
personal guidance + churn warning — the differentiator — disappears.

**What AI depth level is this?**
Level 3 (Engineered): history-aware generation, vision + structured output,
signal computation + AI judgement, schema verification, stored feedback loop.
Not Level 4 — no custom-trained model; that is stated honestly.

**How do member logins work without email?**
Join creates a Supabase Auth user (real email if given, else synthetic
`ff0001@members.forge.local`) linked via `members.auth_user_id`. Login takes
roll number + password; server looks up the auth email and signs in — the
member never sees it. Temporary password `12345678` must be changed on first
login (`src/lib/portal.ts`, `src/app/portal/actions.ts`).

**How does expiry/status work?**
Stored status: pending/active/cancelled. Expiring (≤7 days) and expired are
calculated from expiry date (`memberState`, `src/lib/dates.ts`). Recording a
payment flips pending → active and extends expiry from
`max(today, current expiry)`. Timezone logic is Asia/Karachi throughout
(the admin dashboard label displays Asia/Lahore; same offset, display
only); cron schedule is UTC (16:00 UTC = 21:00 PKT) in `vercel.json`.

**How does the QR attendance work? Is it secure?**
Permanent token = first 32 hex chars of HMAC-SHA256(`forge-checkin:permanent`,
`CRON_SECRET`), generated locally as SVG (`src/lib/qrcode.ts`,
`src/components/EntranceQr.tsx`). Trade-off, stated honestly: a photographed
code could be used from home; owner chose lifetime convenience; rotating
`CRON_SECRET` invalidates the printed code. Check-in is once/day, active
members only.

**How are payments handled? Can members pay online?**
No live gateway. Cash/bank/Easypaisa/JazzCash/card are recorded manually by
admin after receipt — the system never fakes payment detection.
`/api/webhooks/payment-gateway` is a documented HTTP 501 extension point for
a future Safepay/PayFast merchant integration.

**What data do you send to Groq? Privacy?**
Coach: goal/body inputs + attendance aggregates. Form check: exercise +
photo (analysed by the vision model, then discarded — never stored on
disk or in the database; only the structured result is saved).
Retention: behavioural signals (attendance trend, expiry, plan) — member
names/phones are matched back from the database server-side for the
WhatsApp draft links. No phone number, email or roll number is sent to
Groq for any feature. Prompts in `src/lib/prompts.ts`; provider code
only in `src/lib/ai.ts`; key is server-only env `AI_API_KEY`, never
`NEXT_PUBLIC_`.

**How do you control AI cost/quota?**
Free-tier model, per-user daily limits (coach 5, form check 10, retention
10) counted in the database, `max_tokens` cap, temperature 0.4,
image compression before upload, friendly rate-limit errors.

**What if two members share an email / wrong email?**
Known limitation: second portal-login creation can fail with "already
registered"; admin can set/reset password and resend welcome email (resend
resets to temp password first). Wrong-email members are fixed by updating
the record and resending. State this honestly if asked.

**Security measures?**
Hashed passwords via Supabase Auth, RLS + server role checks, zod validation
everywhere, generic login errors, join honeypot + rate limit, secrets in env
vars only, no secrets in repo, admin-only retention/expenses/settings,
public leaderboard exposes first name + initial only.

**Performance choices?**
Homepage static with hourly revalidation, Three.js lazy-loaded, functions in
Singapore near the database, parallel queries, leaderboard cached ~5 min,
images compressed client-side. [TO COMPLETE by Hamza: run Lighthouse in
Chrome DevTools on your laptop and note the scores — it cannot run in
the development VM.]

**What would you build next?**
Google Sheets mirror connection, reception logins, weight/progress tracker,
online payments via Safepay/PayFast, Urdu UI option, AI plan adaptation from
feedback trends.

## Files to be able to explain

`src/lib/ai.ts` (provider), `src/lib/prompts.ts` (prompts + version),
`src/lib/ai-features.ts` (schemas, limits, signals), `src/lib/portal.ts`
(member guard + portal setup), `src/lib/auth.ts` (staff guard),
`src/lib/dates.ts` (expiry states), `src/app/api/join/route.ts`,
`src/app/api/cron/daily/route.ts`, `supabase/migrations/` (schema + RLS).
