import "server-only";
import { prisma } from "@/lib/prisma";

/** 13 tabel database yang bisa dilihat admin lewat menu "Data" di sidebar. */
export const ADMIN_TABLES = [
  { slug: "roles", label: "Peran" },
  { slug: "users", label: "Pengguna" },
  { slug: "areas", label: "Wilayah" },
  { slug: "agencies", label: "Dinas" },
  { slug: "categories", label: "Kategori" },
  { slug: "report_statuses", label: "Status laporan" },
  { slug: "reports", label: "Laporan" },
  { slug: "report_photos", label: "Foto laporan" },
  { slug: "status_histories", label: "Riwayat status" },
  { slug: "comments", label: "Komentar" },
  { slug: "upvotes", label: "Dukungan" },
  { slug: "ratings", label: "Penilaian" },
  { slug: "notifications", label: "Notifikasi" },
] as const;

export type AdminTableSlug = (typeof ADMIN_TABLES)[number]["slug"];

export function findAdminTable(slug: string) {
  return ADMIN_TABLES.find((t) => t.slug === slug);
}

/** Jumlah baris tiap tabel, urutannya sama dengan ADMIN_TABLES. */
export async function getTableCounts(): Promise<Record<AdminTableSlug, number>> {
  const [roles, users, areas, agencies, categories, statuses, reports, photos, histories, comments, upvotes, ratings, notifications] =
    await Promise.all([
      prisma.role.count(),
      prisma.user.count(),
      prisma.area.count(),
      prisma.agency.count(),
      prisma.category.count(),
      prisma.reportStatus.count(),
      prisma.report.count(),
      prisma.reportPhoto.count(),
      prisma.statusHistory.count(),
      prisma.comment.count(),
      prisma.upvote.count(),
      prisma.rating.count(),
      prisma.notification.count(),
    ]);
  return {
    roles, users, areas, agencies, categories, report_statuses: statuses, reports,
    report_photos: photos, status_histories: histories, comments, upvotes, ratings, notifications,
  };
}
