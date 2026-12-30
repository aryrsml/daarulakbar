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

## Testing layar jeda iqomah (mode dev)

Tambahkan jeda untuk waktu sholat di `/admin` (menu **Jeda iqomah**, misal `Subuh` = 15 menit), lalu buka signage dengan override jam khusus `npm run dev`:

```
http://localhost:5173/?testNow=04:20
```

Ganti `04:20` dengan waktu beberapa menit setelah adzan sholat yang diuji. Override ini hanya aktif di mode development (`import.meta.env.DEV`) dan diabaikan pada build produksi. Di produksi, uji dengan mengatur jam perangkat mendekati waktu sholat.

## Data dan integrasi

- Jadwal sholat harian diambil dari API MyQuran dan di-cache per tanggal pada `localStorage`.
- Hadis harian diambil dari endpoint acak MyQuran dan di-cache per tanggal; jeda iqomah dari `masjid_jedawaktu` menampilkan layar khusus selama countdown berlangsung.
- Data signage hanya membaca tabel ber-prefix `masjid_`: `masjid_settings`, `masjid_pengurus`, `masjid_kas_summary`, dan `masjid_jedawaktu`.
- Rute admin tersedia di `/admin/login` dan `/admin`.
- Jalankan SQL pada [supabase-schema.md](./supabase-schema.md) di SQL Editor proyek Supabase sebelum mengaktifkan integrasi data.
- Beri claim `app_metadata.masjid_admin: true` pada akun admin; SQL melindungi semua perubahan tabel masjid dengan claim tersebut.
- Untuk upload background, bucket `masjid-assets` harus tersedia dan kebijakan Storage harus mengizinkan akun admin mengunggah. Konfigurasikan kebijakan bucket melalui Supabase Dashboard; aplikasi tidak mengubah tabel Storage bersama.
