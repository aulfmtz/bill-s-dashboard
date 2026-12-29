# Billionaire Girls — Private Circle Dashboard

Web dashboard bernuansa *Ivory Atelier Luxe* untuk lingkaran pertemanan **Billionaire Girls**.

## Fitur Utama
1. **Dashboard (`/`)** — Menampilkan agenda main terdekat (tempat, tanggal, rundown itinerary, dresscode & palet warna). Jika tidak ada jadwal terdekat yang aktif, halaman otomatis menonjolkan **Bucket List & Wishlist Places**.
2. **Jadwal (`/jadwal`)** — Kalender ketersediaan tiap member. Sistem otomatis menghitung **Top 3 tanggal paling banyak available** beserta keterangan seperti *"Semua orang bisa ikut"* atau *"1 orang gabisa ikut"*.
3. **Tabungan (`/tabungan`)** — Pencatatan kas bulanan (default Rp35.000/orang) lengkap dengan tanda siapa yang sudah lunas, cicilan/sebagian, dan nominal kekurangan. Admin dapat menceklis lunas atau mencatat cicilan.
4. **Album (`/album`)** — Galeri foto & rekap pertemuan yang dapat ditambahkan oleh seluruh member maupun admin.
5. **Mode Tamu (Tanpa Login)** — Semua 4 halaman dapat diakses dan dilihat tanpa perlu login.

## Menjalankan Secara Lokal
```bash
npm install
npm run dev
```
Buka `http://localhost:3000`. Tanpa file `.env.local`, aplikasi berjalan di **Mode Demo Lokal** (data tersimpan di browser).

## Menghubungkan ke Supabase
Ikuti panduan lengkap di [SUPABASE_SETUP.md](./SUPABASE_SETUP.md).
