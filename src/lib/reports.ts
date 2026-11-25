import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { CurrentUser } from "@/lib/dal";

/** Nomor tiket dari id laporan, contoh: LW-2026-00123. Unik karena id unik. */
export function ticketCode(id: number, date = new Date()) {
  return `LW-${date.getFullYear()}-${String(id).padStart(5, "0")}`;
}

/** Laporan yang boleh dilihat publik: ditandai publik, kategori tidak sensitif, dan tidak ditolak. */
export const PUBLIC_REPORT_WHERE = {
  isPublic: true,
  category: { isSensitive: false },
  status: { code: { not: "DITOLAK" } },
} satisfies Prisma.ReportWhereInput;

export function canViewReport(
  report: { userId: number; isPublic: boolean; category: { isSensitive: boolean }; status: { code: string } },
  user: CurrentUser | null,
) {
  if (user && (user.role === "admin" || user.role === "petugas")) return true;
  if (user && report.userId === user.id) return true;
  return report.isPublic && !report.category.isSensitive && report.status.code !== "DITOLAK";
}

/** Nama pelapor yang aman ditampilkan. */
export function reporterName(report: { isAnonymous: boolean; userId: number; user: { name: string } }, viewer: CurrentUser | null) {
  const isStaff = viewer?.role === "admin" || viewer?.role === "petugas";
  if (!report.isAnonymous || isStaff || viewer?.id === report.userId) {
    return report.isAnonymous ? `${report.user.name} (anonim di publik)` : report.user.name;
  }
  return "Warga (anonim)";
}

export const MAX_REPORTS_PER_DAY = 5;
