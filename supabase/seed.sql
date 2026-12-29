-- ============================================================================
-- Billionaire Girls Dashboard — Seed Data
-- Jalankan setelah schema.sql di Supabase SQL Editor
-- ============================================================================

-- 1. Seed 7 Member + 1 Admin
-- Daftar akun:
--   dira     / dira-bills-123
--   rajwa    / rajwa-bills-123
--   rasyida  / rasyida-bills-123
--   namira   / namira-bills-123
--   napp     / napp-bills-123
--   adhwa    / adhwa-bills-123
--   aul      / aul-bills-123
--   admin    / admin-bills-123
insert into public.members (name, username, password_hash, role, accent_color)
values
  ('Dira',    'dira',    crypt('dira-bills-123',    gen_salt('bf')), 'member', '#B69121'),
  ('Rajwa',   'rajwa',   crypt('rajwa-bills-123',   gen_salt('bf')), 'member', '#9D6B53'),
  ('Rasyida', 'rasyida', crypt('rasyida-bills-123', gen_salt('bf')), 'member', '#7B6D8D'),
  ('Namira',  'namira',  crypt('namira-bills-123',  gen_salt('bf')), 'member', '#6B8E78'),
  ('Napp',    'napp',    crypt('napp-bills-123',    gen_salt('bf')), 'member', '#A85C68'),
  ('Adhwa',   'adhwa',   crypt('adhwa-bills-123',   gen_salt('bf')), 'member', '#8C7A5B'),
  ('Aul',     'aul',     crypt('aul-bills-123',     gen_salt('bf')), 'member', '#5D737E'),
  ('Admin',   'admin',   crypt('admin-bills-123',   gen_salt('bf')), 'admin',  '#191614')
on conflict (username) do nothing;

-- 2. Seed 2 Jadwal Hangout Terdekat (26 Des Kebun Raya & 27 Des De Flore, Bogor)
insert into public.hangouts (
  title, event_date, event_time, location, maps_url, dresscode, dresscode_palette, itinerary, notes, is_active
)
values
  (
    'The Girls'' Weekend — Kebun Raya & Bogor Tour',
    '2026-12-26',
    '06.00 – 18.00 WIB',
    'Kebun Raya Bogor & Rajwa''s House',
    'https://maps.google.com/?q=Kebun+Raya+Bogor',
    'Sporty Chic & Comfy Casual — outfit nyaman untuk light workout pagi di Kebun Raya, lalu rapi santai saat berkunjung ke Mahad Aisyah.',
    '["#FAF8F4", "#D8E2DC", "#C5A880", "#4A5759"]'::jsonb,
    '[
      {"time": "Fri · Flex", "activity": "Arrived at Rajwa''s House", "note": "Check-in & kumpul awal The Girls'' Weekend (Bogor Edition)"},
      {"time": "06.00", "activity": "Get Ready for Kebun Raya"},
      {"time": "06.30", "activity": "Head to Kebun Raya"},
      {"time": "07.00 – 09.00", "activity": "Light Workout at Kebun Raya"},
      {"time": "09.00 – 10.30", "activity": "Grab Breakfast in Bogor Kota"},
      {"time": "10.45 / 11.00", "activity": "Head Back to Rajwa''s House"},
      {"time": "13.00", "activity": "Visit Mahad Aisyah (Rasy)"},
      {"time": "17.00 / 18.00", "activity": "Go Back to Rajwa''s House"}
    ]'::jsonb,
    'If there are any additional activities or time adjustments, let''s discuss!',
    true
  ),
  (
    'A Little Fancy Brunch — De Flore, Bogor',
    '2026-12-27',
    '09.00 AM WIB',
    'De Flore, Bogor',
    'https://share.google/LqSH0EY3sdpXCYU5S',
    'MODEST CHIC — A little extra, a lot of elegance. Beautiful outer abayas, flowy silhouettes, elegant fabrics, pretty hijab styling, and chic accessories. Soft glam makeup is a MUST!',
    '["#FAF8F4", "#EAD5D8", "#C5A880", "#6E2335"]'::jsonb,
    '[
      {"time": "06.00", "activity": "Shower, Do Makeup, Get Dressed Up", "note": "Beauty prep: soft glam makeup, get all dolled up & look our absolute best"},
      {"time": "08.00", "activity": "Head to Brunch"},
      {"time": "08.45", "activity": "Arrive at the Venue", "note": "Arriving before opening time to secure our table and avoid the waiting list"},
      {"time": "09.00", "activity": "A Little Fancy Brunch", "note": "Spend a lovely morning together at De Flore, Bogor"},
      {"time": "11.00", "activity": "Finished Brunch"}
    ]'::jsonb,
    'We''ll be arriving before opening time to secure our table and avoid the waiting list, so please make sure to be on time, ladies! Can''t wait to see all my pretty ladies.',
    true
  );

-- 3. Seed Wishlist Places / Bucket List
insert into public.wishlist_places (name, category, location, estimated_budget, notes, suggested_by, visited)
values
  ('Makkah (Umroh insyaaAllah)', 'Spiritual Trip', 'Makkah & Madinah, Arab Saudi', 'Tabungan Bersama & Niat Baik', 'Impian terbesar Billionaire Girls untuk berangkat ibadah Umroh bersama-sama, insyaaAllah.', 'Billionaire Girls', false),
  ('Dubai', 'International Trip', 'Dubai, Uni Emirat Arab', 'Dream Trip', 'Desert safari, fine dining, dan jalan-jalan cantik di Downtown Dubai.', 'Billionaire Girls', false),
  ('Singapore', 'International Trip', 'Singapura', 'Short Getaway', 'City stroll, cafe hopping, shopping di Orchard & Marina Bay.', 'Billionaire Girls', false),
  ('Malaysia', 'International Trip', 'Kuala Lumpur, Malaysia', 'Weekend Escape', 'Kulineran, modest fashion shopping, dan staycation bareng di KL.', 'Billionaire Girls', false);

-- 4. Seed Periode Tabungan Bulanan (Rp35.000 / bulan)
insert into public.savings_periods (period_key, label, target_amount)
values
  ('2026-12', 'Desember 2026', 35000),
  ('2027-01', 'Januari 2027', 35000)
on conflict (period_key) do nothing;

-- 5. Seed Status Pembayaran Awal untuk Desember 2026
insert into public.savings_payments (period_id, member_id, paid_amount, is_paid, paid_at, note)
select
  p.id,
  m.id,
  case m.username
    when 'dira'    then 35000
    when 'rajwa'   then 35000
    when 'rasyida' then 35000
    when 'namira'  then 20000
    when 'napp'    then 35000
    when 'adhwa'   then 0
    when 'aul'     then 35000
    else 0
  end as paid_amount,
  case m.username
    when 'dira'    then true
    when 'rajwa'   then true
    when 'rasyida' then true
    when 'namira'  then false
    when 'napp'    then true
    when 'adhwa'   then false
    when 'aul'     then true
    else false
  end as is_paid,
  case
    when m.username in ('dira', 'rajwa', 'rasyida', 'napp', 'aul') then now() - interval '3 days'
    else null
  end as paid_at,
  case m.username
    when 'namira' then 'Sudah transfer sebagian, sisa menyusul'
    else null
  end as note
from public.savings_periods p
cross join public.members m
where p.period_key = '2026-12'
  and m.role = 'member'
on conflict (period_id, member_id) do nothing;

-- 6. Seed Availability Votes contoh (Januari 2027)
insert into public.availability_votes (member_id, available_date, note)
select m.id, v.dt::date, v.note
from (
  values
    ('dira',    '2027-01-10', 'Bisa seharian'),
    ('rajwa',   '2027-01-10', 'Siang sampai sore aman'),
    ('rasyida', '2027-01-10', null),
    ('namira',  '2027-01-10', 'Gas!'),
    ('napp',    '2027-01-10', null),
    ('adhwa',   '2027-01-10', null),
    ('aul',     '2027-01-10', 'Bisa ikut'),

    ('dira',    '2027-01-17', null),
    ('rajwa',   '2027-01-17', null),
    ('rasyida', '2027-01-17', null),
    ('namira',  '2027-01-17', null),
    ('napp',    '2027-01-17', null),
    ('aul',     '2027-01-17', null),

    ('dira',    '2027-01-24', null),
    ('rajwa',   '2027-01-24', null),
    ('namira',  '2027-01-24', null),
    ('adhwa',   '2027-01-24', null),
    ('aul',     '2027-01-24', null)
) as v(username, dt, note)
join public.members m on m.username = v.username
on conflict (member_id, available_date) do nothing;

-- 7. Seed Album Entries contoh (multi-foto + link Drive)
insert into public.album_entries (title, caption, event_date, location, image_url, photos, drive_url, uploaded_by_name)
values
  (
    'Golden Hour Brunch',
    'Sore santai sambil bahas rencana liburan tahun depan. Semua pakai tone earth & ivory.',
    '2026-11-22',
    'Kopi & Patisserie, Kemang',
    'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1200&q=80',
    '["https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1200&q=80", "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1200&q=80", "https://images.unsplash.com/photo-1559339352-11d035aa65de?auto=format&fit=crop&w=1200&q=80"]'::jsonb,
    'https://drive.google.com',
    'Dira'
  ),
  (
    'Afternoon Matcha Catch-up',
    'Sesi foto spontan habis hujan, akhirnya kumpul lengkap lagi.',
    '2026-10-18',
    'Senopati, Jakarta',
    'https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=1200&q=80',
    '["https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=1200&q=80", "https://images.unsplash.com/photo-1515823064-d6e0c04616a7?auto=format&fit=crop&w=1200&q=80"]'::jsonb,
    null,
    'Aul'
  ),
  (
    'Evening Dinner Celebration',
    'Merayakan pencapaian baru bareng-bareng di akhir bulan.',
    '2026-09-28',
    'SCBD, Jakarta',
    'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=1200&q=80',
    '["https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=1200&q=80", "https://images.unsplash.com/photo-1550966871-3ed3cdb5ed0c?auto=format&fit=crop&w=1200&q=80"]'::jsonb,
    null,
    'Rajwa'
  );
