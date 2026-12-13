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
