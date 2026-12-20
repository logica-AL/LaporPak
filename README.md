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

## Sambungkan Supabase

1. Buat project Supabase untuk Lapor Pak. Jalankan isi berkas
   `supabase/migrations/20261213000100_public_reports.sql` satu kali melalui
   SQL Editor pada database proyek yang masih baru.
2. Salin `.env.example` ke `.env.local` dan isi `VITE_SUPABASE_URL` serta
   `VITE_SUPABASE_PUBLISHABLE_KEY` dari proyek tersebut. Hanya gunakan
   publishable key untuk aplikasi browser. Jangan masukkan secret key atau
   service role ke variabel `VITE_*`.
3. Mulai ulang Vite. Jika Supabase sudah terhubung, halaman menampilkan data
   asli dan database baru akan menampilkan keadaan kosong. Jika kedua
   variabel kosong, aplikasi memakai data contoh.

Migrasi fondasi mengaktifkan Row Level Security pada tabel, memberi akses baca
publik melalui proyeksi RPC, dan belum membuka penulisan laporan dari browser.
Penulisan warga memerlukan migrasi tahap Buat Aduan.

## Daftar, masuk, dan profil

Setelah migrasi baca publik terpasang, jalankan
`supabase/migrations/20261213000200_auth_profiles.sql` satu kali. Migrasi ini
membuat profil Masyarakat saat akun baru dibuat, melengkapi profil akun lama,
dan membatasi perubahan nama tampilan pada profil pemiliknya.

Buka `/register` untuk daftar dan `/login` untuk masuk menggunakan email dan
kata sandi. Menu Profil menampilkan nama tampilan serta email yang hanya dapat
dibaca. Jika konfirmasi email aktif di Supabase, akun baru terlebih dahulu
mendapat panduan konfirmasi sebelum login.

Akun Pemerintah disiapkan oleh pengelola. Setelah pembentukan akun melalui
Supabase Auth, pengelola menetapkan `role = 'pemerintah'` dan `instansi` pada
profil berdasarkan UUID akun yang terverifikasi. Pendaftaran publik selalu
menghasilkan akun Masyarakat.

## Buat Aduan

Jalankan `supabase/migrations/20261213000300_resident_reports.sql` setelah
migrasi akun. Lanjutkan dengan `supabase/migrations/20261213000400_simplify_categories.sql`
untuk memakai kategori Jalan, Fasilitas Umum, dan Lainnya. Migrasi tahap Buat Aduan membuat bucket privat `report-photos` dan operasi
pembuatan laporan serta update warga.

Masuk sebagai Masyarakat, pilih **+ Lapor Kerusakan** di peta, geser peta,
lalu pilih lokasi dan lengkapi laporan. Aplikasi memeriksa laporan aktif
berkategori sama dalam radius 30 meter. Warga dapat menambahkan update pada
laporan yang cocok atau menerbitkan titik baru secara terpisah. Hasilnya
tampil di jurnal dengan foto bukti.

## Penanganan oleh petugas

Setelah migrasi kategori, jalankan
`supabase/migrations/20261213000500_staff_report_workflow.sql`.
Masuk sebagai Pemerintah, buka salah satu aduan dari dashboard, lalu pilih
**Mulai penanganan** atau **Selesaikan laporan**. Catatan dan foto bukti wajib
diisi. Supabase menyimpan status baru dan catatan jurnal dalam satu transaksi.
