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
