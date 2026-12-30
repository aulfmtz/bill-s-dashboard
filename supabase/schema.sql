-- ============================================================================
-- Billionaire Girls Dashboard — Supabase Schema
-- Jalankan file ini di Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. Members & Admin
create table if not exists public.members (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  username text unique not null,
  password_hash text not null,
  role text not null check (role in ('member', 'admin')),
  accent_color text not null default '#B69121',
  avatar_url text,
  bio text,
  hobby text,
  birthday date,
  domicile text,
  instagram text,
  created_at timestamptz not null default now()
);

-- 2. Hangouts (Dashboard Utama: Itinerary, Tempat, Dresscode)
create table if not exists public.hangouts (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  event_date date not null,
  event_time text,
  location text not null,
  maps_url text,
  dresscode text,
  dresscode_palette jsonb not null default '[]'::jsonb,
  itinerary jsonb not null default '[]'::jsonb,
  notes text,
  is_active boolean not null default true,
  updated_at timestamptz not null default now()
);

-- 3. Wishlist Places / Bucket List (tampil di Dashboard saat tidak ada jadwal dekat)
create table if not exists public.wishlist_places (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null default 'Cafe',
  location text,
  estimated_budget text,
  notes text,
  suggested_by text,
  visited boolean not null default false,
  created_at timestamptz not null default now()
);

-- 4. Availability Votes (Jadwal — input tanggal kosong masing-masing member)
create table if not exists public.availability_votes (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members(id) on delete cascade,
  available_date date not null,
  note text,
  created_at timestamptz not null default now(),
  unique (member_id, available_date)
);

-- 5. Savings Periods (Tabungan Bulanan, default nominal Rp35.000)
create table if not exists public.savings_periods (
  id uuid primary key default gen_random_uuid(),
  period_key text unique not null, -- format YYYY-MM, contoh: 2026-12
  label text not null,             -- contoh: Desember 2026
  target_amount integer not null default 35000,
  created_at timestamptz not null default now()
);

-- 6. Savings Payments (Status Lunas / Kurang Berapa per member per bulan)
create table if not exists public.savings_payments (
  id uuid primary key default gen_random_uuid(),
  period_id uuid not null references public.savings_periods(id) on delete cascade,
  member_id uuid not null references public.members(id) on delete cascade,
  paid_amount integer not null default 0,
  is_paid boolean not null default false,
  paid_at timestamptz,
  note text,
  updated_at timestamptz not null default now(),
  unique (period_id, member_id)
);

-- 7. Album Entries (Rekap Foto Main — multi-foto per tempat + opsional link Drive)
create table if not exists public.album_entries (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  caption text,
  event_date date,
  location text,
  image_url text not null,
  photos jsonb not null default '[]'::jsonb,
  drive_url text,
  uploaded_by_name text not null,
  uploaded_by_id uuid references public.members(id) on delete set null,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- Auth RPC: verifikasi username & password tanpa expose password_hash
-- ============================================================================
create or replace function public.login_member(p_username text, p_password text)
returns table (
  id uuid,
  name text,
  username text,
  role text,
  accent_color text,
  avatar_url text,
  bio text,
  hobby text,
  birthday date,
  domicile text,
  instagram text
)
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  return query
  select m.id, m.name, m.username, m.role, m.accent_color, m.avatar_url, m.bio, m.hobby, m.birthday, m.domicile, m.instagram
  from public.members m
  where lower(m.username) = lower(trim(p_username))
    and m.password_hash = crypt(p_password, m.password_hash)
  limit 1;
end;
$$;

-- View aman untuk daftar member (tanpa kolom password_hash)
create or replace view public.members_public as
select id, name, username, role, accent_color, avatar_url, bio, hobby, birthday, domicile, instagram, created_at
from public.members;

-- ============================================================================
-- Row Level Security (RLS)
-- Mode tamu (anon) dapat membaca semua halaman; aksi tulis dijalankan dari app
-- ============================================================================
alter table public.members enable row level security;
alter table public.hangouts enable row level security;
alter table public.wishlist_places enable row level security;
alter table public.availability_votes enable row level security;
alter table public.savings_periods enable row level security;
alter table public.savings_payments enable row level security;
alter table public.album_entries enable row level security;

-- Members: read & update profile
drop policy if exists "Public read members_public" on public.members;
create policy "Public read members_public"
  on public.members for select
  using (true);
drop policy if exists "App update members profile" on public.members;
create policy "App update members profile"
  on public.members for update
  using (true) with check (true);

-- Hangouts
drop policy if exists "Public read hangouts" on public.hangouts;
create policy "Public read hangouts" on public.hangouts for select using (true);
drop policy if exists "App write hangouts" on public.hangouts;
create policy "App write hangouts" on public.hangouts for all using (true) with check (true);

-- Wishlist
drop policy if exists "Public read wishlist" on public.wishlist_places;
create policy "Public read wishlist" on public.wishlist_places for select using (true);
drop policy if exists "App write wishlist" on public.wishlist_places;
create policy "App write wishlist" on public.wishlist_places for all using (true) with check (true);

-- Availability Votes
drop policy if exists "Public read votes" on public.availability_votes;
create policy "Public read votes" on public.availability_votes for select using (true);
drop policy if exists "App write votes" on public.availability_votes;
create policy "App write votes" on public.availability_votes for all using (true) with check (true);

-- Savings Periods
drop policy if exists "Public read savings_periods" on public.savings_periods;
create policy "Public read savings_periods" on public.savings_periods for select using (true);
drop policy if exists "App write savings_periods" on public.savings_periods;
create policy "App write savings_periods" on public.savings_periods for all using (true) with check (true);

-- Savings Payments
drop policy if exists "Public read savings_payments" on public.savings_payments;
create policy "Public read savings_payments" on public.savings_payments for select using (true);
drop policy if exists "App write savings_payments" on public.savings_payments;
create policy "App write savings_payments" on public.savings_payments for all using (true) with check (true);

-- Album Entries
drop policy if exists "Public read album_entries" on public.album_entries;
create policy "Public read album_entries" on public.album_entries for select using (true);
drop policy if exists "App write album_entries" on public.album_entries;
create policy "App write album_entries" on public.album_entries for all using (true) with check (true);

-- Grant execute on login RPC to anon & authenticated
grant execute on function public.login_member(text, text) to anon, authenticated;
grant select on public.members_public to anon, authenticated;

-- 8. Site Settings (Foto Bersama About Us, dll.)
create table if not exists public.site_settings (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);

alter table public.site_settings enable row level security;
drop policy if exists "Public read site_settings" on public.site_settings;
create policy "Public read site_settings" on public.site_settings for select using (true);
drop policy if exists "App write site_settings" on public.site_settings;
create policy "App write site_settings" on public.site_settings for all using (true) with check (true);

-- 9. Live Chat / Life Update Messages (Permanen, khusus Member & Admin)
create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid references public.members(id) on delete set null,
  sender_name text not null,
  sender_avatar text,
  sender_accent text default '#6E5D4F',
  content text,
  image_url text,
  created_at timestamptz not null default now()
);

create index if not exists idx_chat_messages_created_at
  on public.chat_messages (created_at desc);

alter table public.chat_messages enable row level security;
drop policy if exists "App read chat_messages" on public.chat_messages;
create policy "App read chat_messages" on public.chat_messages for select using (true);
drop policy if exists "App write chat_messages" on public.chat_messages;
create policy "App write chat_messages" on public.chat_messages for all using (true) with check (true);

-- 10. Push Notification Subscriptions (Web Push untuk Life Update)
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  member_id uuid references public.members(id) on delete cascade,
  endpoint text unique not null,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

alter table public.push_subscriptions enable row level security;
drop policy if exists "App manage push_subscriptions" on public.push_subscriptions;
create policy "App manage push_subscriptions" on public.push_subscriptions for all using (true) with check (true);

-- 11. Chat Read Receipts (1 baris per member — ringan & realtime)
create table if not exists public.chat_reads (
  member_id uuid primary key references public.members(id) on delete cascade,
  member_name text not null,
  member_avatar text,
  member_accent text default '#6E5D4F',
  last_read_at timestamptz not null default now()
);

alter table public.chat_reads enable row level security;
drop policy if exists "App manage chat_reads" on public.chat_reads;
create policy "App manage chat_reads" on public.chat_reads for all using (true) with check (true);

-- ============================================================================
-- Storage Bucket untuk Upload Foto Album
-- ============================================================================
insert into storage.buckets (id, name, public)
values ('album-photos', 'album-photos', true)
on conflict (id) do nothing;

drop policy if exists "Public read album photos" on storage.objects;
create policy "Public read album photos"
  on storage.objects for select
  using (bucket_id = 'album-photos');

drop policy if exists "Public upload album photos" on storage.objects;
create policy "Public upload album photos"
  on storage.objects for insert
  with check (bucket_id = 'album-photos');

drop policy if exists "Public delete album photos" on storage.objects;
create policy "Public delete album photos"
  on storage.objects for delete
  using (bucket_id = 'album-photos');
