/**
 * Data awal LaporWarga (hanya untuk development).
 *
 * Akun uji (semua password: "laporwarga123"):
 *   admin@laporwarga.test    — Admin
 *   petugas@laporwarga.test  — Petugas
 *   warga@laporwarga.test    — Warga
 *
 * Jalankan: npm run db:seed   (aman dijalankan ulang; data contoh dibuat ulang)
 */
import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

const TEST_PASSWORD = "laporwarga123";

async function main() {
  // --- Peran ---
  const roles = [
    { name: "warga", label: "Warga" },
    { name: "petugas", label: "Petugas" },
    { name: "admin", label: "Admin" },
  ];
  for (const r of roles) {
    await prisma.role.upsert({ where: { name: r.name }, update: { label: r.label }, create: r });
  }
  const role = Object.fromEntries(
    (await prisma.role.findMany()).map((r) => [r.name, r.id]),
  ) as Record<"warga" | "petugas" | "admin", number>;

  // --- Status laporan ---
  const statuses = [
    { code: "DITERIMA", name: "Diterima", order: 1 },
    { code: "DIVERIFIKASI", name: "Diverifikasi", order: 2 },
    { code: "DIPROSES", name: "Diproses", order: 3 },
    { code: "SELESAI", name: "Selesai", order: 4 },
    { code: "DITOLAK", name: "Ditolak", order: 5 },
  ];
  for (const s of statuses) {
    await prisma.reportStatus.upsert({ where: { code: s.code }, update: s, create: s });
  }
  const status = Object.fromEntries(
    (await prisma.reportStatus.findMany()).map((s) => [s.code, s.id]),
  ) as Record<string, number>;

  // --- Dinas ---
  const agencies = [
    { name: "Dinas Pekerjaan Umum", contact: "pu@contoh.go.id" },
    { name: "Dinas Lingkungan Hidup", contact: "dlh@contoh.go.id" },
    { name: "Satpol PP", contact: "satpolpp@contoh.go.id" },
    { name: "BPBD", contact: "bpbd@contoh.go.id" },
    { name: "Kantor Kelurahan", contact: "kelurahan@contoh.go.id" },
  ];
  for (const a of agencies) {
    await prisma.agency.upsert({ where: { name: a.name }, update: a, create: a });
  }
  const agency = Object.fromEntries(
    (await prisma.agency.findMany()).map((a) => [a.name, a.id]),
  ) as Record<string, number>;

  // --- Kategori ---
  const categories = [
    { name: "Infrastruktur", slug: "infrastruktur", icon: "🛣️", description: "Jalan rusak, jembatan, drainase, lampu jalan", agencyId: agency["Dinas Pekerjaan Umum"], slaHours: 72 },
    { name: "Kebersihan", slug: "kebersihan", icon: "🗑️", description: "Sampah menumpuk, TPS liar, saluran tersumbat", agencyId: agency["Dinas Lingkungan Hidup"], slaHours: 48 },
    { name: "Keamanan & Ketertiban", slug: "keamanan", icon: "🛡️", description: "Gangguan ketertiban, PKL liar, parkir liar", agencyId: agency["Satpol PP"], slaHours: 24, isSensitive: true },
    { name: "Bencana", slug: "bencana", icon: "🌊", description: "Banjir, pohon tumbang, longsor", agencyId: agency["BPBD"], slaHours: 12 },
    { name: "Lainnya", slug: "lainnya", icon: "📌", description: "Keluhan lain di lingkungan", agencyId: agency["Kantor Kelurahan"], slaHours: 72 },
  ];
  for (const c of categories) {
    await prisma.category.upsert({ where: { slug: c.slug }, update: c, create: c });
  }
  const category = Object.fromEntries(
    (await prisma.category.findMany()).map((c) => [c.slug, c.id]),
  ) as Record<string, number>;

  // --- Data contoh dibuat ulang setiap seed ---
  await prisma.notification.deleteMany();
  await prisma.rating.deleteMany();
  await prisma.upvote.deleteMany();
  await prisma.comment.deleteMany();
  await prisma.statusHistory.deleteMany();
  await prisma.reportPhoto.deleteMany();
  await prisma.report.deleteMany();
  await prisma.user.deleteMany({ where: { email: { endsWith: "@laporwarga.test" } } });
  await prisma.user.updateMany({ data: { areaId: null } });
  await prisma.area.deleteMany({ where: { type: "RW" } });
  await prisma.area.deleteMany({ where: { type: "KELURAHAN" } });
  await prisma.area.deleteMany({ where: { type: "KECAMATAN" } });

  // --- Wilayah: 1 kecamatan, 3 kelurahan, masing-masing 3 RW ---
  const kecamatan = await prisma.area.create({ data: { name: "Kecamatan Sukamaju", type: "KECAMATAN" } });
  const kelurahanNames = ["Kelurahan Mekarsari", "Kelurahan Sukajadi", "Kelurahan Cempaka"];
  const kelurahan = [];
  for (const name of kelurahanNames) {
    const k = await prisma.area.create({ data: { name, type: "KELURAHAN", parentId: kecamatan.id } });
    for (let rw = 1; rw <= 3; rw++) {
      await prisma.area.create({ data: { name: `RW 0${rw}`, type: "RW", parentId: k.id } });
    }
    kelurahan.push(k);
  }

  // --- Akun uji ---
  const passwordHash = await bcrypt.hash(TEST_PASSWORD, 10);
  const admin = await prisma.user.create({
    data: { name: "Admin LaporWarga", email: "admin@laporwarga.test", passwordHash, roleId: role.admin },
  });
  const petugas = await prisma.user.create({
    data: { name: "Budi Petugas", email: "petugas@laporwarga.test", passwordHash, roleId: role.petugas, areaId: kecamatan.id },
  });
  const warga = await prisma.user.create({
    data: { name: "Siti Warga", email: "warga@laporwarga.test", phone: "081200000000", passwordHash, roleId: role.warga, areaId: kelurahan[0].id },
  });

  // --- Laporan contoh ---
  const year = new Date().getFullYear();
  const samples = [
    { title: "Jalan berlubang depan SD Negeri 2", cat: "infrastruktur", area: 0, statusPath: ["DITERIMA", "DIVERIFIKASI", "DIPROSES"], lat: -6.9147, lng: 107.6098, address: "Jl. Melati No. 12" },
    { title: "Sampah menumpuk di pinggir sungai", cat: "kebersihan", area: 1, statusPath: ["DITERIMA", "DIVERIFIKASI", "DIPROSES", "SELESAI"], lat: -6.9175, lng: 107.6123, address: "Bantaran Sungai Cikapundung" },
    { title: "Lampu jalan mati sepanjang 200 meter", cat: "infrastruktur", area: 2, statusPath: ["DITERIMA"], lat: -6.9121, lng: 107.6071, address: "Jl. Kenanga" },
    { title: "Pohon tumbang menutup sebagian jalan", cat: "bencana", area: 0, statusPath: ["DITERIMA", "DITOLAK"], lat: -6.9133, lng: 107.6145, address: "Jl. Flamboyan" },
  ];

  for (const [i, s] of samples.entries()) {
    const finalStatus = s.statusPath.at(-1)!;
    const created = await prisma.report.create({
      data: {
        ticketCode: `TMP-SEED-${i}`,
        userId: warga.id,
        categoryId: category[s.cat],
        areaId: kelurahan[s.area].id,
        statusId: status[finalStatus],
        assignedToId: s.statusPath.length > 1 ? petugas.id : null,
        title: s.title,
        description: `${s.title}. Mohon segera ditindaklanjuti karena mengganggu warga sekitar.`,
        latitude: s.lat,
        longitude: s.lng,
        address: s.address,
      },
    });
    // Sama dengan ticketCode() di src/lib/reports.ts: nomor tiket diambil dari id.
    const report = await prisma.report.update({
      where: { id: created.id },
      data: { ticketCode: `LW-${year}-${String(created.id).padStart(5, "0")}` },
    });

    let prev: string | null = null;
    for (const code of s.statusPath) {
      await prisma.statusHistory.create({
        data: {
          reportId: report.id,
          fromStatusId: prev ? status[prev] : null,
          toStatusId: status[code],
          changedById: prev ? petugas.id : warga.id,
          note: code === "DITOLAK" ? "Duplikat dengan laporan lain yang sudah ditangani." : null,
        },
      });
      prev = code;
    }

    if (finalStatus === "SELESAI") {
      await prisma.rating.create({ data: { reportId: report.id, userId: warga.id, score: 5, review: "Cepat ditangani, terima kasih!" } });
    }
    await prisma.notification.create({
      data: { userId: warga.id, reportId: report.id, title: `Status laporan ${report.ticketCode}`, body: `Laporan kamu sekarang berstatus ${finalStatus.toLowerCase()}.` },
    });
  }

  const first = await prisma.report.findFirstOrThrow({ orderBy: { id: "asc" } });
  await prisma.comment.create({ data: { reportId: first.id, userId: admin.id, body: "Sudah diteruskan ke Dinas PU." } });
  await prisma.upvote.create({ data: { reportId: first.id, userId: petugas.id } });
  await prisma.reportPhoto.create({ data: { reportId: first.id, url: "/contoh/jalan-berlubang.svg", uploadedById: warga.id } });

  console.log("Seed selesai: 3 akun uji, 13 wilayah, 5 kategori, 4 laporan contoh.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
