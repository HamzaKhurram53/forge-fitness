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
