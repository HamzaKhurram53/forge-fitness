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
