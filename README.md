# LaporWarga

Web app untuk melaporkan kejadian dan keluhan masyarakat, lalu memantaunya sampai selesai ditangani.

Stack: Next.js 16 (App Router) · Tailwind CSS 4 · Prisma 7 · PostgreSQL · sesi cookie JWT (jose + bcrypt).

## Setup lokal

1. Pastikan PostgreSQL berjalan (service `postgresql-x64-18`).
2. Buka `.env`, ganti `GANTI_PASSWORD` dengan password user `postgres`.
   (Template ada di `.env.example`.)
3. Buat database + tabel, lalu isi data awal:

   ```powershell
   npm run db:migrate -- --name init
   npm run db:seed
   ```

4. Jalankan:

   ```powershell
   npm run dev
   ```

   Buka http://localhost:3000

## Akun uji (dari seed)

Semua memakai password `laporwarga123`:

| Email | Peran |
| --- | --- |
| admin@laporwarga.test | Admin |
| petugas@laporwarga.test | Petugas |
| warga@laporwarga.test | Warga |

> `npm run db:seed` menghapus dan membuat ulang laporan + wilayah contoh. Hanya untuk development.

## Script

| Script | Fungsi |
| --- | --- |
| `npm run dev` | Server development |
| `npm run db:migrate` | Buat/terapkan migrasi dari `prisma/schema.prisma` |
| `npm run db:seed` | Isi data awal |
| `npm run db:studio` | Lihat isi database di browser |
| `npm run typecheck` / `npm run lint` | Pemeriksaan kode |

## Struktur

```
prisma/schema.prisma   13 tabel (roles, users, areas, agencies, categories, report_statuses,
                       reports, report_photos, status_histories, comments, upvotes, ratings, notifications)
prisma/seed.ts         data awal + akun uji
src/lib/session.ts     buat/baca/hapus cookie sesi
src/lib/dal.ts         getCurrentUser(), requireUser(...peran)
src/proxy.ts           redirect cepat untuk halaman terlindungi
src/app/actions/auth.ts  daftar, masuk, keluar
src/app/               halaman: /, /masuk, /daftar, /lapor, /laporan, /laporan/[kode],
                       /laporan-saya, /petugas, /admin (+ /kategori, /pengguna, /wilayah)
src/lib/status.ts      alur status: Diterima → Diverifikasi → Diproses → Selesai, atau Ditolak
src/app/actions/staff.ts  ubah status, foto bukti, penugasan, moderasi
src/app/actions/admin.ts  kelola kategori, akun petugas, wilayah
src/lib/uploads.ts     validasi + simpan foto ke storage/uploads (disajikan lewat /api/uploads)
```

## Tahapan

- [x] Tahap 1 — Fondasi: proyek, skema database, login & peran
- [x] Tahap 2 — Alur warga: form laporan + foto + peta, nomor tiket, daftar & peta publik
- [x] Tahap 3 — Alur petugas & admin: ubah status, moderasi, kelola kategori
- [x] Tahap 4 — Dukungan, komentar, notifikasi, statistik, rating, PWA, persiapan deploy

## Notifikasi email (opsional)

Notifikasi selalu tersimpan di aplikasi (ikon lonceng). Untuk juga mengirim email,
isi `SMTP_*` dan `MAIL_FROM` di `.env` (lihat `.env.example`), misalnya dari
Brevo, Mailgun, atau Gmail SMTP dengan App Password. Tanpa SMTP, email hanya dicatat di log server.

## Deploy

Aplikasi ini butuh: Node.js 20+, PostgreSQL, dan **penyimpanan file yang permanen** untuk foto.

> Foto saat ini disimpan di folder `storage/uploads`. Hosting serverless seperti Vercel
> **tidak menyimpan file secara permanen**, jadi pilih salah satu:
> 1. Server/VPS atau platform dengan disk permanen (Railway volume, Render disk, VPS biasa), atau
> 2. Ganti penyimpanan ke Cloudinary / S3 — cukup ubah `src/lib/uploads.ts`.

Langkah umum:

1. Siapkan database PostgreSQL (Supabase, Neon, Railway, atau server sendiri).
2. Isi environment variable di hosting: `DATABASE_URL`, `SESSION_SECRET` (string acak baru, minimal 32 karakter),
   `APP_URL`, dan `SMTP_*` bila ingin email.
3. Terapkan migrasi ke database produksi (jangan pakai `migrate dev` di produksi):

   ```powershell
   npx prisma migrate deploy
   ```

4. Build dan jalankan:

   ```powershell
   npm run build
   npm run start
   ```

5. Buat akun admin pertama. Jangan jalankan `db:seed` di produksi (seed menghapus data contoh dan
   membuat akun dengan password yang tertulis di README). Cara aman: daftar lewat `/daftar`, lalu ubah
   perannya jadi admin lewat `npm run db:studio` (kolom `role_id` di tabel `users`), atau minta
   bantuan untuk membuat skrip admin pertama.
6. Pastikan situs berjalan di **HTTPS** supaya bisa dipasang sebagai aplikasi (PWA) di HP.
