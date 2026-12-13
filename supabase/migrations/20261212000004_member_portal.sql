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
set roll_number = 'FF-' || lpad(o.rn::text, 4, '0')
from ordered as o
where m.id = o.id;

-- Move the sequence past every roll number already in use, so the next
-- member gets a fresh, unused number even if this file is re-run.
select setval(
  'public.member_roll_seq',
  coalesce((select max(cast(substr(roll_number, 4) as integer)) from public.members), 0),
  true
);

-- New members get their roll number from the sequence automatically.
-- Inserts (public join API, staff "Add a member") must NOT pass roll_number.
alter table public.members
  alter column roll_number set default 'FF-' || lpad(nextval('public.member_roll_seq')::text, 4, '0');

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
