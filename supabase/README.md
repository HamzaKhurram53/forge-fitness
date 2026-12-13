# FORGE FITNESS — Supabase database

Migrations for the gym system (DHA Phase 3, Lahore · 10 AM - 11 PM ·
+92 309 9486187). Nothing here has been run against a live Supabase project
yet — these are files to apply when the project is created.

## Files, in order

| File | What it does |
|---|---|
| `migrations/20261212000001_initial_schema.sql` | `pgcrypto`, all 9 tables, checks, foreign keys, indexes, `updated_at` triggers |
| `migrations/20261212000002_row_level_security.sql` | Role helper functions, RLS on every table, policies, explicit grants, plus the commented first-admin / reception SQL |
| `migrations/20261212000003_seed_plans_and_settings.sql` | Price list and gym settings (idempotent) |

Tables: `profiles`, `plans`, `settings`, `members`, `payments`, `expenses`,
`reminder_logs`, `report_logs`, `integration_logs`.

Seeded plans (PKR): `admission` 3,000 (one-time), `monthly` 7,000,
`quarterly` 20,000 (3 months), `half_yearly` 40,000 (6 months), `yearly`
84,000, `personal_training` 15,000 (add-on, 1 month).

## Applying them

Either way works; keep the order.

**Supabase CLI** (preferred, keeps a migration history):

```bash
supabase link --project-ref <your-project-ref>
supabase db push
```

**SQL editor:** open the project → SQL Editor, then paste and run file 1, then
2, then 3. The files are written to be safe to re-run (tables/indexes
`if not exists`, policies and triggers dropped before re-creating, seeds
`on conflict do nothing`), with one caveat: re-running file 1 will **not**
change a table that already exists with different columns. Schema changes
after launch go in a new migration file.

## Creating the first admin (once, by hand)

A migration must not create logins or hold a password, so this is a manual
step. There is a chicken-and-egg here — nobody is an admin yet, so the first
profile row is inserted from the SQL editor, which runs as `postgres` and is
not subject to RLS.

1. **Create the login.** Supabase dashboard → **Authentication → Users → Add
   user**. Email `forgefitness1226@gmail.com`, a strong password, and tick
   **Auto Confirm User** so the account can sign in immediately.
2. **Turn off public sign-ups.** Authentication → Sign In / Providers → Email
   → switch off "Allow new users to sign up". Staff accounts are created by
   the admin; gym members never get a login.
3. **Give that login the admin role.** Run in the SQL editor — it finds the
   auth user by email, so there is no uuid to copy, and running it twice is
   harmless:

```sql
insert into public.profiles (id, email, full_name, role)
select u.id, u.email::text, 'Hamza', 'admin'
from auth.users as u
where lower(u.email::text) = lower('forgefitness1226@gmail.com')
on conflict (id) do update
  set email      = excluded.email,
      full_name  = excluded.full_name,
      role       = 'admin',
      updated_at = now();
```

If it reports **0 rows**, the auth user does not exist yet or the email was
typed differently. Check what is actually there:

```sql
select id, email, email_confirmed_at from auth.users;
```

4. **Verify:**

```sql
select email, full_name, role from public.profiles;
select slug, name, price_pkr, duration_months, kind from public.plans order by sort_order;
```

## Adding reception staff

Same shape: create and auto-confirm the user in **Authentication → Users**
first, then replace the name and email and run:

```sql
insert into public.profiles (id, email, full_name, role)
select u.id, u.email::text, 'Reception Staff Name', 'reception'
from auth.users as u
where lower(u.email::text) = lower('reception@example.com')
on conflict (id) do update
  set email      = excluded.email,
      full_name  = excluded.full_name,
      role       = 'reception',
      updated_at = now();
```

To remove someone's access, delete their `profiles` row (their login then has
no role and sees only the public price list) and delete or ban the auth user
in the dashboard. Members and payments they recorded are kept; `created_by` /
`recorded_by` just become null.

## Who can do what

| | anon (website) | reception | admin | service role (server) |
|---|---|---|---|---|
| `plans` | select active | select all | all | all |
| `profiles` | — | select own | all | all |
| `members` | — | select, insert, update | all, incl. delete | all |
| `payments` | — | select, insert | all | all |
| `expenses` | — | — | all | all |
| `settings` | — | — | all | all |
| `reminder_logs`, `report_logs`, `integration_logs` | — | — | all | all |

Points worth knowing:

- **No public member insert.** The website join form must post to a server
  API route that validates the input and inserts with the service role
  (`source = 'public'`, `status = 'pending'`). With the anon key alone,
  nobody can read member phone numbers or write junk rows.
- **Reception cannot edit or delete a payment** after recording it, and cannot
  delete anything at all. Corrections are an admin job — that is what makes
  the daily report worth trusting.
- **The service role key is server-only.** It bypasses RLS completely. It
  belongs in server environment variables, never in `NEXT_PUBLIC_*`, never in
  the browser, never in this repo.
- Role checks go through `public.is_admin()` / `public.is_staff()` /
  `public.current_profile_role()`, which are `security definer` with a pinned
  empty `search_path`. That is what stops the policy on `profiles` recursing
  into itself. They only ever report the caller's own role.

## Conventions the app should follow

- **Money is whole PKR** (`integer`). Income comes from summing
  `payments.amount_pkr`, never from re-pricing members against today's plan
  prices — so a later price rise does not rewrite past reports.
- **Business dates are `date`** (`start_date`, `expiry_date`, `paid_at`,
  `expense_date`). Compute "today" in `Asia/Karachi` in the app before
  sending or comparing them; a server running in UTC is a day behind Lahore
  for part of every night.
- **"Expired" is not a status.** `status` is `pending` / `active` /
  `cancelled`; an expired member is `active` with `expiry_date < today`. No
  nightly job needs to flip rows for the data to be right.
- **Claim a log row before sending.** `reminder_logs` is unique on
  `(member_id, expiry_date, reminder_type)` and `report_logs` on
  `(report_type, period_key)` — daily `'2026-12-12'`, monthly `'2026-12'`.
  Insert first, send, then update `status`/`sent_at`/`error`. If the insert
  conflicts, someone already sent it; skip. This is the guard against a member
  getting two expiry emails, or the admin getting two daily reports, when a
  cron job retries or overlaps.
- **Members with no email** cannot get a reminder: log them as `skipped`
  rather than failing the run, and surface them in the daily report so
  reception can call or WhatsApp them.
- Never put API keys, tokens or payment credentials in
  `integration_logs.payload` or `report_logs.payload`.

## Known gaps / decisions to confirm

- **Exact address.** Only "DHA Phase 3, Lahore, Pakistan" was given, so that
  is all the `settings` seed holds. Add the building/street when confirmed.
- **Personal training** is seeded as a 1-month add-on at PKR 15,000. If it is
  sold as a session block instead, update that `plans` row.
- **`members.plan_slug` is `not null`** and `start_date` defaults to today, so
  every member always has a plan. `expiry_date` may be null (a pending
  website sign-up nobody has confirmed yet).
- **One plan per member.** A member on a membership *plus* personal training
  is recorded as their membership plan, with personal training as its own
  `payments` row (`plan_slug = 'personal_training'`, with `period_start` /
  `period_end`). If personal training needs its own expiry tracking and
  reminders, that wants a `member_subscriptions` table in a later migration.
- **No attendance / check-in table**, and no `updated_at` on `payments` or the
  log tables (they are append-style records; `created_at` is the audit trail).
- Phone numbers are stored as given. Normalise to `+92…` in the app before
  inserting, or the same member will look like two people.
