-- FORGE FITNESS — roll numbers without dash (FF0001 instead of FF-0001)
--
-- OPTIONAL: the site code already displays FF0001 and accepts both formats
-- at login, so it works before and after this migration. Run this only to
-- make the stored values match the display format.
--
-- Existing portal logins are unaffected: synthetic login emails
-- (ff-0001@members.forge.local) live in Supabase Auth, not in this table,
-- and are not changed. New synthetic emails will use the no-dash form.
--
-- Safe to re-run.

update public.members
set roll_number = replace(roll_number, '-', '')
where roll_number like '%-%';

alter table public.members
  alter column roll_number set default 'FF' || lpad(nextval('public.member_roll_seq')::text, 4, '0');
