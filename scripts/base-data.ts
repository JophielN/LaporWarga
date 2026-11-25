/**
 * Data dasar yang wajib ada agar aplikasi jalan: peran, status laporan,
 * dan (bila masih kosong) dinas + kategori awal. Tidak menghapus apa pun,
 * jadi aman dijalankan berulang kali di produksi.
 *
 *   npm run db:init
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

export async function ensureBaseData(prisma: PrismaClient) {
  for (const r of [
    { name: "warga", label: "Warga" },
    { name: "petugas", label: "Petugas" },
    { name: "admin", label: "Admin" },
  ]) {
    await prisma.role.upsert({ where: { name: r.name }, update: {}, create: r });
  }

  for (const s of [
    { code: "DITERIMA", name: "Diterima", order: 1 },
    { code: "DIVERIFIKASI", name: "Diverifikasi", order: 2 },
    { code: "DIPROSES", name: "Diproses", order: 3 },
    { code: "SELESAI", name: "Selesai", order: 4 },
    { code: "DITOLAK", name: "Ditolak", order: 5 },
  ]) {
    await prisma.reportStatus.upsert({ where: { code: s.code }, update: {}, create: s });
  }

  // Dinas & kategori awal hanya dibuat kalau belum ada kategori sama sekali,
  // supaya tidak menimpa pengaturan yang sudah diubah admin.
  if ((await prisma.category.count()) > 0) return { categoriesCreated: false };

  const agencyNames = ["Dinas Pekerjaan Umum", "Dinas Lingkungan Hidup", "Satpol PP", "BPBD", "Kantor Kelurahan"];
  const agency: Record<string, number> = {};
  for (const name of agencyNames) {
    const a = await prisma.agency.upsert({ where: { name }, update: {}, create: { name } });
    agency[name] = a.id;
  }

  const categories = [
    { name: "Infrastruktur", slug: "infrastruktur", icon: "🛣️", description: "Jalan rusak, jembatan, drainase, lampu jalan", agencyId: agency["Dinas Pekerjaan Umum"], slaHours: 72 },
    { name: "Kebersihan", slug: "kebersihan", icon: "🗑️", description: "Sampah menumpuk, TPS liar, saluran tersumbat", agencyId: agency["Dinas Lingkungan Hidup"], slaHours: 48 },
    { name: "Keamanan & Ketertiban", slug: "keamanan", icon: "🛡️", description: "Gangguan ketertiban, PKL liar, parkir liar", agencyId: agency["Satpol PP"], slaHours: 24, isSensitive: true },
    { name: "Bencana", slug: "bencana", icon: "🌊", description: "Banjir, pohon tumbang, longsor", agencyId: agency["BPBD"], slaHours: 12 },
    { name: "Lainnya", slug: "lainnya", icon: "📌", description: "Keluhan lain di lingkungan", agencyId: agency["Kantor Kelurahan"], slaHours: 72 },
  ];
  for (const c of categories) await prisma.category.create({ data: c });
  return { categoriesCreated: true };
}

// Dijalankan langsung: npm run db:init
if (process.argv[1]?.replace(/\\/g, "/").endsWith("scripts/base-data.ts")) {
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  ensureBaseData(prisma)
    .then((r) => console.log(`Data dasar siap.${r.categoriesCreated ? " Dinas & kategori awal dibuat." : " Kategori sudah ada, tidak diubah."}`))
    .catch((e) => {
      console.error(e);
      process.exit(1);
    })
    .finally(() => prisma.$disconnect());
}
