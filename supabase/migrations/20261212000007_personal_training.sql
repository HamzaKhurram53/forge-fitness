-- FORGE FITNESS — personal training add-on flag on members
--
-- Set when a member ticks "Add personal training" on the public join form
-- or staff tick it on the add-member form. The price itself lives in the
-- plans table (slug 'personal_training', PKR 15,000); this column only
-- records that the member requested it, so admin knows to collect it with
-- the joining fee. It does not affect membership expiry.
--
-- The site code tolerates this column not existing yet (inserts/updates
-- retry without the flag), so deploy order does not matter.
--
-- Safe to re-run.

alter table public.members
  add column if not exists personal_training boolean not null default false;
