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
