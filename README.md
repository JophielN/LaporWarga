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
| `npm run db:init` | Isi data dasar (peran, status, kategori awal) tanpa menghapus apa pun |
| `npm run admin:create` | Buat akun admin pertama (aman untuk produksi) |
| `npm run start:prod` | Terapkan migrasi lalu jalankan server produksi |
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

Aplikasi dikemas sebagai **Docker image** (`Dockerfile`), jadi langkahnya sama di Railway, Render, maupun VPS.
Saat container mulai, `npm run start:prod` otomatis menerapkan migrasi database (`prisma migrate deploy`)
lalu menjalankan server.

Yang dibutuhkan di mana pun:

| Kebutuhan | Keterangan |
| --- | --- |
| PostgreSQL | Database produksi (terpisah dari laptop) |
| Disk permanen di `/data` | Tempat foto (`UPLOAD_DIR=/data/uploads`, sudah default di image) |
| `DATABASE_URL` | Alamat database produksi |
| `SESSION_SECRET` | String acak baru, minimal 32 karakter |
| `APP_URL` | Alamat publik, mis. `https://lapor.domainmu.id` |
| `SMTP_*`, `MAIL_FROM` | Opsional, untuk email notifikasi |

Cek kesehatan: buka `/api/health` → harus `{"ok":true,"database":true,"uploads":true}`.

### Setelah deploy pertama (wajib, sekali saja)

Jalankan dari laptop dengan `DATABASE_URL` menunjuk ke database **produksi** (salin dari dashboard hosting):

```powershell
$env:DATABASE_URL = "postgresql://...url-database-produksi..."
npm run admin:create -- --email admin@domainmu.id --name "Nama Admin"
Remove-Item Env:DATABASE_URL
```

Skrip ini membuat peran, status, dinas, dan kategori awal (bila belum ada), lalu akun admin.
Password ditanyakan di terminal dan tidak ditampilkan. Setelah itu masuk sebagai admin dan
**tambahkan kecamatan & kelurahan** di menu Admin → Wilayah (warga butuh kelurahan untuk melapor).

> Jangan jalankan `npm run db:seed` di produksi: seed menghapus laporan & wilayah lalu membuat akun uji.

### Railway

1. Push repo ke GitHub, lalu di Railway: **New Project → Deploy from GitHub repo**. Railway memakai `Dockerfile` otomatis.
2. Tambah **PostgreSQL** ke project, lalu di service aplikasi isi variable
   `DATABASE_URL = ${{Postgres.DATABASE_URL}}`, `SESSION_SECRET`, `APP_URL`.
3. Di service aplikasi: **Add Volume** dengan mount path `/data`.
   Image berjalan sebagai user non-root; bila `/api/health` menunjukkan `"uploads":false`,
   tambahkan variable `RAILWAY_RUN_UID=0`.
4. Settings → Networking → **Generate Domain** (atau pasang domain sendiri), isi `APP_URL` sesuai domain itu.
5. Settings → Healthcheck path: `/api/health`.

### Render

1. **New → PostgreSQL** (catat *Internal Database URL*).
2. **New → Web Service** dari repo GitHub, runtime **Docker**.
3. Environment: `DATABASE_URL` (Internal URL tadi), `SESSION_SECRET`, `APP_URL`.
4. **Disks → Add Disk**, mount path `/data`. Disk permanen hanya tersedia di instance berbayar;
   di instance gratis foto akan hilang setiap deploy/restart.
5. Health Check Path: `/api/health`.

### VPS (Ubuntu + Docker)

```bash
git clone <repo> laporwarga && cd laporwarga
cp .env.production.example .env.production   # lalu isi POSTGRES_PASSWORD, SESSION_SECRET, APP_URL
docker compose --env-file .env.production up -d --build
```

`docker-compose.yml` menjalankan aplikasi + PostgreSQL 18 dengan volume permanen untuk database dan foto.
Aplikasi hanya mendengar di `127.0.0.1:3000`; pasang HTTPS di depannya, misalnya dengan **Caddy**
(`/etc/caddy/Caddyfile`):

```
lapor.domainmu.id {
    reverse_proxy 127.0.0.1:3000
}
```

Buat admin pertama dari laptop lewat SSH tunnel (database hanya terbuka untuk localhost di VPS):

```powershell
ssh -N -L 5433:127.0.0.1:5433 user@ip-vps      # biarkan terminal ini terbuka
```

Di terminal lain, jalankan langkah *Setelah deploy pertama* di atas dengan
`DATABASE_URL = "postgresql://laporwarga:<POSTGRES_PASSWORD>@localhost:5433/laporwarga?schema=public"`.

Backup rutin: `docker compose exec db pg_dump -U laporwarga laporwarga > backup.sql` dan salin volume `uploads`.

### Wajib HTTPS

PWA (pasang ke layar utama) dan cookie login yang aman (`secure`) butuh HTTPS. Railway dan Render
menyediakannya otomatis; di VPS lewat Caddy seperti di atas.
