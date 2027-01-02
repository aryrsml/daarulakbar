# Masjid Digital Signage

SPA signage Masjid Daarul Akbar menggunakan Vue 3, Vite, Vue Router, Tailwind CSS, dan Supabase.

## Menjalankan aplikasi

```sh
npm install
npm run dev
```

Salin `.env.example` menjadi `.env.local`, lalu isi URL dan anon/publishable key publik Supabase proyek. Jangan gunakan secret/service-role key pada variabel `VITE_`; Vite memblokir key rahasia dari bundle browser. Jika key publik belum tersedia, layar signage tetap berjalan dengan gambar dan jadwal lokal, sedangkan dashboard admin menampilkan pesan konfigurasi.

## Validasi

```sh
npm test
npm run build
```

## Testing layar jeda iqomah & pengumuman (mode dev)

Tambahkan jeda untuk waktu sholat di `/admin` (menu **Jeda iqomah**, misal `Subuh` = 15 menit), lalu buka signage dengan override waktu khusus `npm run dev`. Query `testNow` (`HH:MM` atau `HH:MM:SS`) menggeser jam, sedangkan `testDate` (`YYYY-MM-DD`) menggeser tanggal beserta jadwal sholat hari tersebut:

```
http://localhost:5173/?testNow=04:20
http://localhost:5173/?testDate=2026-12-31&testNow=18:25:50
http://localhost:5173/?testDate=2027-01-01&testNow=11:59:50
```

Dengan data jeda iqomah saat ini (Maghrib 12 menit, jadwal kota 1108):

- `?testDate=2026-12-31&testNow=18:25:50` — sisa jeda iqomah Maghrib 10 detik, lalu masuk layar **Waktu sholat telah tiba** selama 15 menit (18:26–18:41).
- `?testDate=2026-12-31&testNow=18:30:00` — langsung berada di layar pengumuman setelah iqomah.
- `?testDate=2027-01-01&testNow=11:59:50` — hari Jumat, tepat pukul 12:00 masuk layar **Dengarkan khutbah dan laksanakan sholat jumat** selama 30 menit (12:00–12:30) tanpa jeda iqomah.

Override ini hanya aktif di mode development (`import.meta.env.DEV`) dan diabaikan pada build produksi. Di produksi, uji dengan mengatur jam perangkat mendekati waktu sholat.

## Data dan integrasi

- Jadwal sholat harian diambil dari API MyQuran dan di-cache per tanggal pada `localStorage`.
- Hadis random diambil dari MyQuran setiap pergantian waktu sholat, lalu di-cache per tanggal dan waktu sholat pada `localStorage`; saat jaringan bermasalah, hadis tersimpan atau hadis sebelumnya tetap dipakai sebagai fallback.
- Jeda iqomah dari `masjid_jedawaktu` menampilkan layar khusus selama countdown berlangsung. Wording dan durasi layar tiba waktu sholat diambil dari `masjid_jedaiqamah`; durasinya diatur dalam menit lewat kolom `durasi_tiba_waktu_solat_menit` (default 15).
- Data signage hanya membaca tabel ber-prefix `masjid_`: `masjid_settings`, `masjid_pengurus`, `masjid_kas_summary`, `masjid_jedawaktu`, dan `masjid_jedaiqamah`.
- Rute admin tersedia di `/admin/login` dan `/admin`.
- Menu **Wording** di `/admin` mengatur teks layar jeda iqamah dan teks saat waktu sholat tiba.
- Jalankan SQL pada [supabase-schema.md](./supabase-schema.md) di SQL Editor proyek Supabase sebelum mengaktifkan integrasi data.
- Beri claim `app_metadata.masjid_admin: true` pada akun admin; SQL melindungi semua perubahan tabel masjid dengan claim tersebut.
- Untuk upload background, bucket `masjid-assets` harus tersedia dan kebijakan Storage harus mengizinkan akun admin mengunggah. Konfigurasikan kebijakan bucket melalui Supabase Dashboard; aplikasi tidak mengubah tabel Storage bersama.
