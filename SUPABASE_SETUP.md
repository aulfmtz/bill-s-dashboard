# Panduan Setup Supabase — Billionaire Girls Dashboard

Aplikasi ini bisa langsung dicoba **tanpa setup Supabase** (otomatis menggunakan Mode Demo Lokal). Saat kamu siap menghubungkannya ke database online Supabase agar semua 7 member & Admin berbagi data yang sama secara live, ikuti 5 langkah singkat ini:

---

## Langkah 1: Buat Project di Supabase
1. Buka [https://supabase.com](https://supabase.com) dan login (bisa pakai akun GitHub atau Google).
2. Klik **New Project**.
3. Isi:
   - **Name:** `billionaire-girls`
   - **Database Password:** buat password yang aman (simpan baik-baik)
   - **Region:** pilih `Southeast Asia (Singapore)` agar cepat dari Indonesia.
4. Klik **Create new project** dan tunggu ~1–2 menit sampai selesai.

---

## Langkah 2: Jalankan Skema Database (`schema.sql`)
1. Di sidebar kiri Supabase Dashboard, buka **SQL Editor**.
2. Klik **New query**.
3. Salin seluruh isi file `supabase/schema.sql`, paste ke editor, lalu klik **Run**.
4. Pastikan muncul pesan `Success. No rows returned`.
   > Script ini otomatis membuat 7 tabel, fungsi login aman (`pgcrypto`), kebijakan RLS (mode tamu read-only), dan Storage bucket `album-photos` untuk upload foto.

---

## Langkah 3: Isi Data Awal & Akun (`seed.sql`)
1. Klik **New query** lagi di **SQL Editor**.
2. Salin seluruh isi file `supabase/seed.sql`, paste, lalu klik **Run**.
3. 8 akun otomatis terbuat dengan password ter-enkripsi:

| Nama | Username | Password | Hak Akses |
| :--- | :--- | :--- | :--- |
| Dira | `dira` | `dira-bills-123` | Member (isi jadwal & tambah album foto) |
| Rajwa | `rajwa` | `rajwa-bills-123` | Member (isi jadwal & tambah album foto) |
| Rasyida | `rasyida` | `rasyida-bills-123` | Member (isi jadwal & tambah album foto) |
| Namira | `namira` | `namira-bills-123` | Member (isi jadwal & tambah album foto) |
| Napp | `napp` | `napp-bills-123` | Member (isi jadwal & tambah album foto) |
| Adhwa | `adhwa` | `adhwa-bills-123` | Member (isi jadwal & tambah album foto) |
| Aul | `aul` | `aul-bills-123` | Member (isi jadwal & tambah album foto) |
| **Admin** | `admin` | `admin-bills-123` | **Admin** (edit dashboard/itinerary/dresscode + ceklis lunas tabungan kas + semua akses member) |

> **Mode Tamu:** Siapa pun yang membuka web tanpa login tetap bisa melihat seluruh halaman (Dashboard, Jadwal, Tabungan, Album) secara *read-only*.

---

## Langkah 4: Hubungkan API Key ke Aplikasi
1. Di Supabase Dashboard, buka **Project Settings** (ikon gerigi di kiri bawah) -> **API**.
2. Salin **Project URL** dan **anon public** key.
3. Buat file `.env.local` di root folder proyek ini (sejajar dengan `package.json`), lalu isi:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOi...
   ```
4. Restart server Next.js (`npm run dev`). Indikator di sudut header akan otomatis berpindah dari **Mode Demo** ke **Supabase Terhubung**.

---

## Langkah 5 (Opsional): Deploy Online ke Vercel
1. Push repository ini ke GitHub.
2. Buka [https://vercel.com](https://vercel.com) -> **Add New Project** -> pilih repo ini.
3. Di bagian **Environment Variables**, masukkan `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. Klik **Deploy** — dalam ~1 menit web Billionaire Girls sudah bisa dibuka dari HP semua member!
