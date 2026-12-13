# Lapor Pak

Peta aduan publik dan jurnal penanganan fasilitas umum. Aplikasi web responsif sesuai SRS Lapor Pak.

## Pratinjau lokal

Gunakan Node.js 22.12 atau yang lebih baru.

```bash
npm ci
npm run dev
```

Buka alamat yang ditampilkan Vite. Pratinjau lokal menyediakan peta Leaflet,
daftar aduan, Kabar Terbaru, dan detail jurnal dengan data contoh. Peta memakai
tile OpenStreetMap dan memerlukan koneksi internet. Jalankan
`npm run build` untuk mengecek tipe dan membuat build produksi.

## Tahapan pengembangan

| Tahap | Isi |
| --- | --- |
| 1 | Fondasi React, Vite, TypeScript, Tailwind, dan layar baca publik |
| 2 | Migrasi Supabase dan integrasi sumber data publik |
| 3 | Daftar, masuk, keluar, profil, serta prasyarat akun petugas |
| 4 | Buat laporan, foto, kandidat aktif dalam radius 30 m, dan update warga |
| 5 | Kontribusi Saya, dashboard petugas, transisi status dan jurnal resmi |
| 6 | Uji integrasi dan penerapan Vercel |

Buat satu branch per tahap berikutnya, jalankan build, lalu commit dan push
setelah perubahan siap ditinjau. Simpan perubahan database sebagai migrasi SQL
di `supabase/migrations`.
