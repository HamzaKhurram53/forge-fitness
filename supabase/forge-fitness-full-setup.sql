-- FORGE FITNESS — initial schema
-- Gym: DHA Phase 3, Lahore, Pakistan. Timings: 10 AM - 11 PM.
-- All money is stored as whole PKR (integer). Dates that are business dates
-- (membership start/expiry, payment date, expense date) are `date`, not
-- timestamps, so they do not shift with time zones. The app should compute
-- "today" in Asia/Karachi when it sends these values.
--
-- Column names here are the contract with the Next.js app. Do not rename
-- them without changing the app in the same commit.
--
-- Tables use IF NOT EXISTS so re-pasting this file in the Supabase SQL editor
-- does not error out. Note that means this file will NOT alter a table that
-- already exists with different columns — write a new migration for that.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- updated_at trigger helper
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- profiles: one row per Supabase Auth user who is staff.
-- A person can have an auth.users row and no profile; they then have no role
-- and RLS gives them nothing except the public (active) plans.
-- ---------------------------------------------------------------------------

create table if not exists public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  email      text not null,
  full_name  text,
  role       text not null default 'reception'
               check (role in ('admin', 'reception')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- One staff profile per email address, case-insensitively.
create unique index if not exists profiles_email_lower_key
  on public.profiles (lower(email));

-- ---------------------------------------------------------------------------
-- plans: price list. slug is the stable key the app and members reference.
-- ---------------------------------------------------------------------------

create table if not exists public.plans (
  slug            text primary key,
  name            text not null,
  price_pkr       integer not null check (price_pkr >= 0),
  duration_months integer check (duration_months is null or duration_months > 0),
  kind            text not null
                    check (kind in ('membership', 'admission', 'addon')),
  is_active       boolean not null default true,
  sort_order      integer not null default 0,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index if not exists plans_active_sort_idx
  on public.plans (is_active, sort_order);

-- ---------------------------------------------------------------------------
-- settings: small key/value store (gym details etc.). Admin-only under RLS,
-- because it holds the admin report email. The public website should read
-- public gym details from app config, or via a server route.
-- ---------------------------------------------------------------------------

create table if not exists public.settings (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- members
-- status: 'pending' = joined via the website / not yet confirmed and paid,
--         'active'  = confirmed member (expiry_date says until when),
--         'cancelled' = no longer a member.
-- "Expired" is deliberately NOT a status: it is active + expiry_date < today,
-- so no nightly job has to flip rows for the data to stay correct.
-- ---------------------------------------------------------------------------

create table if not exists public.members (
  id              uuid primary key default gen_random_uuid(),
  full_name       text not null check (btrim(full_name) <> ''),
  phone           text not null check (btrim(phone) <> ''),
  email           text,
  plan_slug       text not null
                    references public.plans (slug)
                    on update cascade on delete restrict,
  status          text not null default 'pending'
                    check (status in ('pending', 'active', 'cancelled')),
  start_date      date not null default current_date,
  expiry_date     date,
  admission_paid  boolean not null default false,
  notes           text,
  source          text not null default 'staff'
                    check (source in ('public', 'staff')),
  created_by      uuid references public.profiles (id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  check (expiry_date is null or expiry_date >= start_date)
);

create index if not exists members_expiry_date_idx
  on public.members (expiry_date);
create index if not exists members_status_expiry_date_idx
  on public.members (status, expiry_date);
create index if not exists members_phone_idx
  on public.members (phone);
create index if not exists members_email_lower_idx
  on public.members (lower(email)) where email is not null;
create index if not exists members_plan_slug_idx
  on public.members (plan_slug);
create index if not exists members_created_at_idx
  on public.members (created_at desc);

-- ---------------------------------------------------------------------------
-- payments: money in. One row per amount actually received, so a part
-- payment or a separate admission fee is its own row. Reports sum this
-- table; they should never infer income from members/plans.
-- ---------------------------------------------------------------------------

create table if not exists public.payments (
  id           uuid primary key default gen_random_uuid(),
  member_id    uuid not null
                 references public.members (id) on delete cascade,
  amount_pkr   integer not null check (amount_pkr > 0),
  method       text not null
                 check (method in ('cash', 'bank', 'easypaisa', 'jazzcash', 'card')),
  plan_slug    text references public.plans (slug)
                 on update cascade on delete restrict,
  paid_at      date not null default current_date,
  period_start date,
  period_end   date,
  note         text,
  recorded_by  uuid references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now(),
  check (period_start is null or period_end is null or period_end >= period_start)
);

create index if not exists payments_paid_at_idx
  on public.payments (paid_at desc);
create index if not exists payments_member_paid_at_idx
  on public.payments (member_id, paid_at desc);
create index if not exists payments_plan_slug_idx
  on public.payments (plan_slug) where plan_slug is not null;

-- ---------------------------------------------------------------------------
-- expenses: money out (rent, salaries, electricity, plus 'other').
-- Admin-only under RLS.
-- ---------------------------------------------------------------------------

create table if not exists public.expenses (
  id           uuid primary key default gen_random_uuid(),
  category     text not null
                 check (category in ('rent', 'salaries', 'electricity', 'other')),
  amount_pkr   integer not null check (amount_pkr > 0),
  expense_date date not null default current_date,
  note         text,
  created_by   uuid references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists expenses_expense_date_idx
  on public.expenses (expense_date desc);
create index if not exists expenses_category_date_idx
  on public.expenses (category, expense_date desc);

-- ---------------------------------------------------------------------------
-- reminder_logs: one row per (member, expiry_date, reminder_type).
-- The unique constraint is what stops a member getting the same
-- "expiring in 2 days" email twice if a cron job runs again or overlaps.
-- The job should insert/claim the row first, then send, then update status.
-- ---------------------------------------------------------------------------

create table if not exists public.reminder_logs (
  id            uuid primary key default gen_random_uuid(),
  member_id     uuid not null
                  references public.members (id) on delete cascade,
  expiry_date   date not null,
  reminder_type text not null default 'expiry_2day',
  status        text not null default 'queued'
                  check (status in ('queued', 'sent', 'failed', 'skipped')),
  error         text,
  sent_at       timestamptz,
  created_at    timestamptz not null default now(),
  unique (member_id, expiry_date, reminder_type)
);

create index if not exists reminder_logs_member_idx
  on public.reminder_logs (member_id, created_at desc);
create index if not exists reminder_logs_status_created_idx
  on public.reminder_logs (status, created_at desc);
create index if not exists reminder_logs_expiry_date_idx
  on public.reminder_logs (expiry_date);

-- ---------------------------------------------------------------------------
-- report_logs: one row per (report_type, period_key).
-- period_key examples: daily -> '2026-12-12', monthly -> '2026-12'.
-- The unique constraint stops duplicate daily / monthly profit-loss emails.
-- payload keeps the numbers that were actually sent, for later checking.
-- ---------------------------------------------------------------------------

create table if not exists public.report_logs (
  id          uuid primary key default gen_random_uuid(),
  report_type text not null check (report_type in ('daily', 'monthly')),
  period_key  text not null,
  status      text not null default 'queued'
                check (status in ('queued', 'sent', 'failed', 'skipped')),
  payload     jsonb,
  error       text,
  sent_at     timestamptz,
  created_at  timestamptz not null default now(),
  unique (report_type, period_key)
);

create index if not exists report_logs_status_created_idx
  on public.report_logs (status, created_at desc);
create index if not exists report_logs_created_at_idx
  on public.report_logs (created_at desc);

-- ---------------------------------------------------------------------------
-- integration_logs: audit trail for outside services (e.g. Google Sheets
-- sync, email provider). entity_id is text because it may hold a member
-- uuid, a payment uuid, or an external id. Never put secrets, API keys or
-- full payment credentials in payload.
-- ---------------------------------------------------------------------------

create table if not exists public.integration_logs (
  id          uuid primary key default gen_random_uuid(),
  integration text not null,
  action      text not null,
  status      text not null
                check (status in ('success', 'failed', 'skipped')),
  entity_type text,
  entity_id   text,
  error       text,
  payload     jsonb,
  created_at  timestamptz not null default now()
);

create index if not exists integration_logs_integration_created_idx
  on public.integration_logs (integration, created_at desc);
create index if not exists integration_logs_status_created_idx
  on public.integration_logs (status, created_at desc);
create index if not exists integration_logs_entity_idx
  on public.integration_logs (entity_type, entity_id)
  where entity_id is not null;

-- ---------------------------------------------------------------------------
-- updated_at triggers (every table that has an updated_at column)
-- ---------------------------------------------------------------------------

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists plans_set_updated_at on public.plans;
create trigger plans_set_updated_at
  before update on public.plans
  for each row execute function public.set_updated_at();

drop trigger if exists settings_set_updated_at on public.settings;
create trigger settings_set_updated_at
  before update on public.settings
  for each row execute function public.set_updated_at();

drop trigger if exists members_set_updated_at on public.members;
create trigger members_set_updated_at
  before update on public.members
  for each row execute function public.set_updated_at();

drop trigger if exists expenses_set_updated_at on public.expenses;
create trigger expenses_set_updated_at
  before update on public.expenses
  for each row execute function public.set_updated_at();
-- FORGE FITNESS — row level security and table grants
--
-- Who can do what
--   anon (public website, publishable/anon key)
--     - SELECT active plans only. Nothing else.
--     - NO direct member insert: the public join form posts to a server API
--       route, which validates the input and inserts with the service role.
--       That keeps member phone numbers/emails unreadable from the browser
--       and stops anyone with the anon key writing junk rows straight into
--       the database.
--   reception (signed in, profiles.role = 'reception')
--     - SELECT own profile
--     - SELECT plans
--     - SELECT / INSERT / UPDATE members
--     - SELECT / INSERT payments
--     - NO expenses, NO settings, NO reminder/report/integration logs,
--       NO plan or profile changes, and NO deletes anywhere.
--   admin (signed in, profiles.role = 'admin')
--     - Everything, including expenses, reports/logs, settings and deletes.
--   service_role (server only)
--     - Bypasses RLS in Supabase. Used by server API routes and cron jobs
--       (public join form, reminder emails, daily/monthly reports, sheets
--       sync). The service role key must never reach the browser.
--
-- Signed-in users with no profiles row have no role, so they get only the
-- active plans a logged-out visitor gets.

-- ---------------------------------------------------------------------------
-- Role helpers
--
-- SECURITY DEFINER is the point here: a policy on public.profiles that
-- itself queried public.profiles as the calling user would recurse
-- ("infinite recursion detected in policy for relation profiles").
-- Running the lookup as the function owner skips RLS for that one lookup.
-- search_path is pinned to '' and every name is fully qualified, so the
-- function cannot be redirected to look-alike tables. The functions only
-- ever return the *caller's own* role (they key off auth.uid()), so they
-- leak nothing about other staff.
-- ---------------------------------------------------------------------------

create or replace function public.current_profile_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.role
  from public.profiles as p
  where p.id = (select auth.uid())
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.current_profile_role() = 'admin', false)
$$;

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.current_profile_role() in ('admin', 'reception'), false)
$$;

-- Only signed-in staff checks need these. Anon policies below do not call
-- them, so anon gets no execute grant.
revoke all on function public.current_profile_role() from public, anon;
revoke all on function public.is_admin()             from public, anon;
revoke all on function public.is_staff()             from public, anon;

grant execute on function public.current_profile_role() to authenticated, service_role;
grant execute on function public.is_admin()             to authenticated, service_role;
grant execute on function public.is_staff()             to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Enable RLS on every table
-- ---------------------------------------------------------------------------

alter table public.profiles         enable row level security;
alter table public.plans            enable row level security;
alter table public.settings         enable row level security;
alter table public.members          enable row level security;
alter table public.payments         enable row level security;
alter table public.expenses         enable row level security;
alter table public.reminder_logs    enable row level security;
alter table public.report_logs      enable row level security;
alter table public.integration_logs enable row level security;

-- ---------------------------------------------------------------------------
-- Table grants (privileges first, then RLS narrows the rows)
--
-- Grants are stated explicitly instead of relying on Supabase default
-- privileges, which have changed over time. `authenticated` is granted the
-- verbs an admin needs; the policies below are what stop reception using
-- the ones that are not theirs. Anon is granted SELECT on plans and nothing
-- else, so private tables are not even reachable with the anon key.
-- ---------------------------------------------------------------------------

revoke all on public.profiles, public.plans, public.settings, public.members,
              public.payments, public.expenses, public.reminder_logs,
              public.report_logs, public.integration_logs
  from anon, authenticated;

grant select on public.plans to anon;

grant select, insert, update, delete on public.profiles         to authenticated;
grant select, insert, update, delete on public.plans            to authenticated;
grant select, insert, update, delete on public.settings         to authenticated;
grant select, insert, update, delete on public.members          to authenticated;
grant select, insert, update, delete on public.payments         to authenticated;
grant select, insert, update, delete on public.expenses         to authenticated;
grant select, insert, update, delete on public.reminder_logs    to authenticated;
grant select, insert, update, delete on public.report_logs      to authenticated;
grant select, insert, update, delete on public.integration_logs to authenticated;

-- Service role bypasses RLS, but it still needs table privileges.
grant all on public.profiles, public.plans, public.settings, public.members,
             public.payments, public.expenses, public.reminder_logs,
             public.report_logs, public.integration_logs
  to service_role;

-- ---------------------------------------------------------------------------
-- profiles: read your own row; admins manage everyone.
-- Reception cannot insert/update/delete profiles, so nobody can promote
-- themselves to admin from the app.
-- ---------------------------------------------------------------------------

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles
  for select
  to authenticated
  using (id = (select auth.uid()));

drop policy if exists "profiles_admin_all" on public.profiles;
create policy "profiles_admin_all"
  on public.profiles
  for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- ---------------------------------------------------------------------------
-- plans: active plans are public (the website price list); staff also see
-- inactive/old plans so existing members still make sense; only admins
-- change prices.
-- ---------------------------------------------------------------------------

drop policy if exists "plans_select_active" on public.plans;
create policy "plans_select_active"
  on public.plans
  for select
  to anon, authenticated
  using (is_active = true);

drop policy if exists "plans_select_staff" on public.plans;
create policy "plans_select_staff"
  on public.plans
  for select
  to authenticated
  using ((select public.is_staff()));

drop policy if exists "plans_insert_admin" on public.plans;
create policy "plans_insert_admin"
  on public.plans
  for insert
  to authenticated
  with check ((select public.is_admin()));

drop policy if exists "plans_update_admin" on public.plans;
create policy "plans_update_admin"
  on public.plans
  for update
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "plans_delete_admin" on public.plans;
create policy "plans_delete_admin"
  on public.plans
  for delete
  to authenticated
  using ((select public.is_admin()));

-- ---------------------------------------------------------------------------
-- settings: admin only, read and write (it holds the admin report email).
-- ---------------------------------------------------------------------------

drop policy if exists "settings_admin_all" on public.settings;
create policy "settings_admin_all"
  on public.settings
  for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- ---------------------------------------------------------------------------
-- members: staff run the front desk; only an admin deletes a member.
-- No anon policy at all — public sign-ups go through the server API.
-- ---------------------------------------------------------------------------

drop policy if exists "members_select_staff" on public.members;
create policy "members_select_staff"
  on public.members
  for select
  to authenticated
  using ((select public.is_staff()));

drop policy if exists "members_insert_staff" on public.members;
create policy "members_insert_staff"
  on public.members
  for insert
  to authenticated
  with check ((select public.is_staff()));

drop policy if exists "members_update_staff" on public.members;
create policy "members_update_staff"
  on public.members
  for update
  to authenticated
  using ((select public.is_staff()))
  with check ((select public.is_staff()));

drop policy if exists "members_delete_admin" on public.members;
create policy "members_delete_admin"
  on public.members
  for delete
  to authenticated
  using ((select public.is_admin()));

-- ---------------------------------------------------------------------------
-- payments: reception takes money and can see what was taken, but cannot
-- edit or delete a payment afterwards. Corrections are an admin job, which
-- is what keeps the daily report trustworthy.
-- ---------------------------------------------------------------------------

drop policy if exists "payments_select_staff" on public.payments;
create policy "payments_select_staff"
  on public.payments
  for select
  to authenticated
  using ((select public.is_staff()));

drop policy if exists "payments_insert_staff" on public.payments;
create policy "payments_insert_staff"
  on public.payments
  for insert
  to authenticated
  with check ((select public.is_staff()));

drop policy if exists "payments_update_admin" on public.payments;
create policy "payments_update_admin"
  on public.payments
  for update
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "payments_delete_admin" on public.payments;
create policy "payments_delete_admin"
  on public.payments
  for delete
  to authenticated
  using ((select public.is_admin()));

-- ---------------------------------------------------------------------------
-- expenses: admin only. Reception never sees rent, salaries or electricity.
-- ---------------------------------------------------------------------------

drop policy if exists "expenses_admin_all" on public.expenses;
create policy "expenses_admin_all"
  on public.expenses
  for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- ---------------------------------------------------------------------------
-- Logs: written by server jobs with the service role; readable and
-- manageable by admins only.
-- ---------------------------------------------------------------------------

drop policy if exists "reminder_logs_admin_all" on public.reminder_logs;
create policy "reminder_logs_admin_all"
  on public.reminder_logs
  for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "report_logs_admin_all" on public.report_logs;
create policy "report_logs_admin_all"
  on public.report_logs
  for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "integration_logs_admin_all" on public.integration_logs;
create policy "integration_logs_admin_all"
  on public.integration_logs
  for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- ===========================================================================
-- FIRST ADMIN — do this by hand, once. It is commented out on purpose:
-- a migration must not create logins, and there is no password in this repo.
--
-- 1. In the Supabase dashboard: Authentication -> Users -> Add user.
--    Email forgefitness1226@gmail.com, choose a strong password, and tick
--    "Auto Confirm User" so the account can sign in straight away.
--    (Also turn OFF public sign-ups: Authentication -> Sign In / Providers
--    -> Email -> "Allow new users to sign up". Staff accounts are created
--    by the admin, never self-service.)
-- 2. Then run this in the SQL editor. It looks the auth user up by email,
--    so there is no uuid to copy by hand, and it is safe to run twice:
--
-- insert into public.profiles (id, email, full_name, role)
-- select u.id, u.email::text, 'Hamza', 'admin'
-- from auth.users as u
-- where lower(u.email::text) = lower('forgefitness1226@gmail.com')
-- on conflict (id) do update
--   set email      = excluded.email,
--       full_name  = excluded.full_name,
--       role       = 'admin',
--       updated_at = now();
--
-- If that inserts 0 rows, the auth user does not exist yet, or the email
-- was typed differently in the dashboard. Check with:
--   select id, email, email_confirmed_at from auth.users;
--
-- RECEPTION STAFF — same idea. Create the user in Authentication -> Users
-- first (auto-confirm), replace the name and email below, then run it:
--
-- insert into public.profiles (id, email, full_name, role)
-- select u.id, u.email::text, 'Reception Staff Name', 'reception'
-- from auth.users as u
-- where lower(u.email::text) = lower('reception@example.com')
-- on conflict (id) do update
--   set email      = excluded.email,
--       full_name  = excluded.full_name,
--       role       = 'reception',
--       updated_at = now();
--
-- Removing a staff member: delete their profiles row to cut off access
-- immediately (their login then has no role), and delete or ban the auth
-- user in the dashboard. Members/payments they recorded are kept, with
-- created_by / recorded_by set to null.
-- ===========================================================================
-- FORGE FITNESS — seed price list and gym settings
--
-- Prices in whole PKR, as given on 2026-12-11:
--   Admission 3,000 · Monthly 7,000 · 3 months 20,000 · 6 months 40,000
--   Yearly 84,000 · Personal training 15,000
--
-- This runs as the migration/SQL-editor role (postgres), so RLS does not
-- block it. Both inserts are ON CONFLICT DO NOTHING: re-running this file
-- never duplicates rows and never overwrites a price or setting the admin
-- has since changed in the dashboard. To change a price later, update the
-- plans row (existing payments keep the amount actually charged, because
-- payments.amount_pkr is stored per payment).
--
-- Note on personal_training: duration_months = 1, i.e. PKR 15,000 per month
-- as an add-on on top of a membership. If it is ever sold as a one-off block
-- instead, change that row, not the app.
-- admission has no duration (null) — it is a one-time joining fee.

insert into public.plans
  (slug, name, price_pkr, duration_months, kind, is_active, sort_order)
values
  ('admission',         'Admission Fee',     3000, null, 'admission',  true, 0),
  ('monthly',           'Monthly',           7000, 1,    'membership', true, 1),
  ('quarterly',         '3 Months',         20000, 3,    'membership', true, 2),
  ('half_yearly',       '6 Months',         40000, 6,    'membership', true, 3),
  ('yearly',            'Yearly',           84000, 12,   'membership', true, 4),
  ('personal_training', 'Personal Training', 15000, 1,   'addon',      true, 5)
on conflict (slug) do nothing;

-- Gym details. Admin-only under RLS (see 20261212000002), because this row
-- also carries the email that daily and monthly reports go to.
-- Only "DHA Phase 3, Lahore" was given — there is no street/building address
-- here on purpose. Add the exact address when it is confirmed rather than
-- guessing one.
insert into public.settings (key, value)
values (
  'gym',
  jsonb_build_object(
    'name',          'FORGE FITNESS',
    'address',       'DHA Phase 3, Lahore, Pakistan',
    'area',          'DHA Phase 3',
    'city',          'Lahore',
    'country',       'Pakistan',
    'phone',         '+92 309 9486187',
    'whatsapp',      '+92 309 9486187',
    'admin_email',   'forgefitness1226@gmail.com',
    'timings',       '10 AM - 11 PM',
    'opening_time',  '10:00',
    'closing_time',  '23:00',
    'currency',      'PKR',
    'timezone',      'Asia/Karachi',
    'reminder_days_before_expiry', 2,
    'payment_methods', jsonb_build_array('cash', 'bank', 'easypaisa', 'jazzcash', 'card'),
    'expense_categories', jsonb_build_array('rent', 'salaries', 'electricity', 'other')
  )
)
on conflict (key) do nothing;

-- ===========================================================================
-- FORGE FITNESS — member portal (migration 20261212000004, appended)
-- Roll numbers, portal logins, announcements, member self-access RLS.
-- Run the whole file in the Supabase SQL editor; see the migration file for notes.
-- ===========================================================================
-- FORGE FITNESS — member portal (roll numbers, portal logins, announcements)
--
-- What this adds:
--   * Every member gets a roll number (FF-0001, FF-0002, ...) assigned by the
--     database, in join order. Roll numbers are never reused, even if a
--     member is deleted.
--   * members.auth_user_id links a member to their Supabase Auth login, and
--     members.must_change_password forces a password change on first login.
--     The password itself lives in Supabase Auth, never in this table.
--   * public.announcements for gym announcements shown in the member portal.
--   * RLS: a signed-in member can read only their own member row and their
--     own payments, and only active announcements. Staff access is unchanged.
--
-- This runs as the migration/SQL-editor role (postgres), so RLS does not
-- block it. It is safe to re-run: every step is IF NOT EXISTS / guarded, and
-- the backfill only touches members that do not have a roll number yet.

-- ---------------------------------------------------------------------------
-- Roll-number sequence + columns on members
-- ---------------------------------------------------------------------------

create sequence if not exists public.member_roll_seq;

-- The roll number is assigned by nextval() in the column default, which
-- runs as the inserting role (service_role for the public join API,
-- authenticated for staff "Add a member"). Without USAGE on the sequence
-- those inserts fail with 42501 "permission denied for sequence
-- member_roll_seq" even though the table insert itself is allowed.
grant usage, select on sequence public.member_roll_seq to service_role, authenticated;

alter table public.members
  add column if not exists roll_number text,
  add column if not exists auth_user_id uuid references auth.users (id) on delete set null,
  add column if not exists must_change_password boolean not null default true;

-- Backfill roll numbers for members created before this migration, in the
-- order they joined, so the earliest member is FF-0001.
with ordered as (
  select id, row_number() over (order by created_at, id) as rn
  from public.members
  where roll_number is null
)
update public.members as m
set roll_number = 'FF' || lpad(o.rn::text, 4, '0')
from ordered as o
where m.id = o.id;

-- Move the sequence past every roll number already in use, so the next
-- member gets a fresh, unused number even if this file is re-run.
select setval(
  'public.member_roll_seq',
  coalesce((select max(cast(substr(roll_number, 3) as integer)) from public.members), 0),
  true
);

-- New members get their roll number from the sequence automatically.
-- Inserts (public join API, staff "Add a member") must NOT pass roll_number.
alter table public.members
  alter column roll_number set default 'FF' || lpad(nextval('public.member_roll_seq')::text, 4, '0');

alter table public.members
  alter column roll_number set not null;

create unique index if not exists members_roll_number_key
  on public.members (roll_number);
create index if not exists members_auth_user_id_idx
  on public.members (auth_user_id);

-- ---------------------------------------------------------------------------
-- Announcements
-- ---------------------------------------------------------------------------

create table if not exists public.announcements (
  id         uuid primary key default gen_random_uuid(),
  title      text not null,
  body       text not null,
  is_active  boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.announcements enable row level security;

revoke all on public.announcements from anon, authenticated;

grant select, insert, update, delete on public.announcements to authenticated;
grant all on public.announcements to service_role;

-- Any signed-in user (staff or member) can read active announcements.
drop policy if exists "announcements_select_active" on public.announcements;
create policy "announcements_select_active"
  on public.announcements
  for select
  to authenticated
  using (is_active = true);

-- Only admins can create / change / delete announcements (and can also read
-- inactive ones, via this policy).
drop policy if exists "announcements_admin_all" on public.announcements;
create policy "announcements_admin_all"
  on public.announcements
  for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- ---------------------------------------------------------------------------
-- Member self-access (does NOT weaken staff access)
--
-- Staff policies from 20261212000002 are untouched. These two policies add
-- one more way to read a row: the member the row belongs to.
-- A member has no profiles row, so is_staff() is false for them and the
-- staff policies do not apply; only these own-row policies do.
-- ---------------------------------------------------------------------------

drop policy if exists "members_select_own" on public.members;
create policy "members_select_own"
  on public.members
  for select
  to authenticated
  using (auth_user_id = (select auth.uid()));

drop policy if exists "payments_select_own" on public.payments;
create policy "payments_select_own"
  on public.payments
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.members as m
      where m.id = payments.member_id
        and m.auth_user_id = (select auth.uid())
    )
  );


-- ===========================================================================
-- Attendance (20261212000005_attendance.sql)
-- ===========================================================================

-- FORGE FITNESS — attendance (QR check-in + manual marking)
--
-- One row per member per day. Members check in by scanning the entrance QR
-- code (a daily-rotating signed link to /checkin); reception/admin can also
-- mark a member present manually from /admin/attendance.
--
-- RLS:
--   admin     — full access
--   reception — read + mark present (front-desk job), no deletes
--   member    — read only their own attendance rows
--   anon      — nothing
--   service_role — bypasses RLS (server check-in endpoint), still needs grants
--
-- Safe to re-run: IF NOT EXISTS / drop-policy-if-exists throughout.

create table if not exists public.attendance (
  id              uuid primary key default gen_random_uuid(),
  member_id       uuid not null references public.members (id) on delete cascade,
  attendance_date date not null,
  checked_in_at   timestamptz not null default now(),
  source          text not null default 'qr' check (source in ('qr', 'manual')),
  unique (member_id, attendance_date)
);

create index if not exists attendance_date_idx
  on public.attendance (attendance_date);
create index if not exists attendance_member_date_idx
  on public.attendance (member_id, attendance_date desc);

alter table public.attendance enable row level security;

-- Grants first, then RLS narrows the rows (same pattern as the other tables;
-- do not rely on Supabase default privileges, they have changed over time).
revoke all on public.attendance from anon, authenticated;

grant select, insert, update, delete on public.attendance to authenticated;
grant all on public.attendance to service_role;

-- Admin: everything.
drop policy if exists "attendance_admin_all" on public.attendance;
create policy "attendance_admin_all"
  on public.attendance
  for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- Staff (admin + reception): see attendance and mark members present.
drop policy if exists "attendance_select_staff" on public.attendance;
create policy "attendance_select_staff"
  on public.attendance
  for select
  to authenticated
  using ((select public.is_staff()));

drop policy if exists "attendance_insert_staff" on public.attendance;
create policy "attendance_insert_staff"
  on public.attendance
  for insert
  to authenticated
  with check ((select public.is_staff()));

-- Member: read only their own attendance (same own-row pattern as payments).
drop policy if exists "attendance_select_own" on public.attendance;
create policy "attendance_select_own"
  on public.attendance
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.members as m
      where m.id = attendance.member_id
        and m.auth_user_id = (select auth.uid())
    )
  );


-- Roll numbers display without dash (FF0001); code accepts both formats
-- at login. See migrations/20261212000006_roll_number_no_dash.sql.


-- Personal training add-on flag (join form / add-member checkbox).
-- See migrations/20261212000007_personal_training.sql.
alter table public.members
  add column if not exists personal_training boolean not null default false;


-- AI features: AI Coach plans, AI Form Check results, AI Retention runs.
-- See migrations/20261213000008_ai_features.sql.
-- FORGE FITNESS — AI features (AI Coach, AI Form Check, AI Retention)
--
-- Stores AI inputs/outputs so members see their plan & form-check history
-- after logout/login, feedback can measure AI quality, and the admin can
-- re-read the last retention run. Form-check PHOTOS are never stored —
-- only the result JSON. The AI provider never receives phone/email/roll.
--
-- RLS:
--   admin     — full access
--   member    — read/insert/update only their own ai_plans/ai_form_checks
--               (update is for the feedback buttons)
--   reception — nothing (AI retention is admin-only; coach/form-check are
--               member features written via the service role)
--   anon      — nothing
--   service_role — bypasses RLS (server actions), still needs grants
--
-- Safe to re-run: IF NOT EXISTS / drop-policy-if-exists throughout.

create table if not exists public.ai_plans (
  id         uuid primary key default gen_random_uuid(),
  member_id  uuid not null references public.members (id) on delete cascade,
  inputs     jsonb not null,
  plan       jsonb not null,
  model      text not null,
  feedback   text check (feedback in ('fits', 'not_quite')),
  created_at timestamptz not null default now()
);

create table if not exists public.ai_form_checks (
  id         uuid primary key default gen_random_uuid(),
  member_id  uuid not null references public.members (id) on delete cascade,
  exercise   text not null,
  result     jsonb not null,
  model      text not null,
  feedback   text check (feedback in ('accurate', 'not_accurate')),
  created_at timestamptz not null default now()
);

create table if not exists public.ai_retention_runs (
  id         uuid primary key default gen_random_uuid(),
  result     jsonb not null,
  model      text not null,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists ai_plans_member_created_idx
  on public.ai_plans (member_id, created_at desc);
create index if not exists ai_form_checks_member_created_idx
  on public.ai_form_checks (member_id, created_at desc);
create index if not exists ai_retention_runs_created_idx
  on public.ai_retention_runs (created_at desc);

alter table public.ai_plans enable row level security;
alter table public.ai_form_checks enable row level security;
alter table public.ai_retention_runs enable row level security;

-- Grants first, then RLS narrows the rows (same pattern as attendance).
revoke all on public.ai_plans from anon, authenticated;
revoke all on public.ai_form_checks from anon, authenticated;
revoke all on public.ai_retention_runs from anon, authenticated;

grant select, insert, update on public.ai_plans to authenticated;
grant select, insert, update on public.ai_form_checks to authenticated;
grant select, insert on public.ai_retention_runs to authenticated;
grant all on public.ai_plans to service_role;
grant all on public.ai_form_checks to service_role;
grant all on public.ai_retention_runs to service_role;

-- Admin: everything, on all three tables.
drop policy if exists "ai_plans_admin_all" on public.ai_plans;
create policy "ai_plans_admin_all"
  on public.ai_plans for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "ai_form_checks_admin_all" on public.ai_form_checks;
create policy "ai_form_checks_admin_all"
  on public.ai_form_checks for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "ai_retention_runs_admin_all" on public.ai_retention_runs;
create policy "ai_retention_runs_admin_all"
  on public.ai_retention_runs for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- Member: only their own coach plans (read, create, feedback update).
drop policy if exists "ai_plans_own" on public.ai_plans;
create policy "ai_plans_own"
  on public.ai_plans for all to authenticated
  using (
    exists (
      select 1 from public.members as m
      where m.id = ai_plans.member_id
        and m.auth_user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.members as m
      where m.id = ai_plans.member_id
        and m.auth_user_id = (select auth.uid())
    )
  );

-- Member: only their own form checks (read, create, feedback update).
drop policy if exists "ai_form_checks_own" on public.ai_form_checks;
create policy "ai_form_checks_own"
  on public.ai_form_checks for all to authenticated
  using (
    exists (
      select 1 from public.members as m
      where m.id = ai_form_checks.member_id
        and m.auth_user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.members as m
      where m.id = ai_form_checks.member_id
        and m.auth_user_id = (select auth.uid())
    )
  );
