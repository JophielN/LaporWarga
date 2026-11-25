import "server-only";
import { prisma } from "@/lib/prisma";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const dayKey = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }); // YYYY-MM-DD
const dayLabel = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "Asia/Jakarta" });

function avg(xs: number[]) {
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
}

/**
 * Hitung statistik untuk dashboard admin.
 * Skala MVP (ribuan laporan) cukup dihitung di aplikasi; untuk data besar pindahkan ke SQL agregat.
 */
export async function getStats(now = new Date()) {
  const [reports, statuses, ratings] = await Promise.all([
    prisma.report.findMany({
      take: 10000,
      orderBy: { createdAt: "desc" },
      select: {
        createdAt: true,
        status: { select: { code: true } },
        category: { select: { name: true, slaHours: true } },
        area: { select: { name: true } },
        history: { orderBy: { createdAt: "asc" }, select: { createdAt: true, fromStatusId: true, toStatus: { select: { code: true } } } },
      },
    }),
    prisma.reportStatus.findMany({ orderBy: { order: "asc" }, select: { code: true, name: true } }),
    prisma.rating.aggregate({ _avg: { score: true }, _count: true }),
  ]);

  const firstResponseHours: number[] = [];
  const resolveHours: number[] = [];
  let withinSla = 0;
  let responded = 0;

  const byCategory = new Map<string, number>();
  const byArea = new Map<string, number>();
  const byStatus = new Map<string, number>();

  for (const r of reports) {
    byCategory.set(r.category.name, (byCategory.get(r.category.name) ?? 0) + 1);
    byArea.set(r.area?.name ?? "Tanpa wilayah", (byArea.get(r.area?.name ?? "Tanpa wilayah") ?? 0) + 1);
    byStatus.set(r.status.code, (byStatus.get(r.status.code) ?? 0) + 1);

    // Respons pertama = perubahan status pertama oleh petugas (riwayat yang punya status lama).
    const first = r.history.find((h) => h.fromStatusId !== null);
    if (first) {
      const h = (first.createdAt.getTime() - r.createdAt.getTime()) / HOUR;
      firstResponseHours.push(h);
      responded++;
      if (h <= r.category.slaHours) withinSla++;
    }
    const done = r.history.find((h) => h.toStatus.code === "SELESAI");
    if (done) resolveHours.push((done.createdAt.getTime() - r.createdAt.getTime()) / HOUR);
  }

  // Tren 30 hari terakhir, per hari (WIB), termasuk hari tanpa laporan.
  const days: { key: string; label: string; value: number }[] = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(now.getTime() - i * DAY);
    days.push({ key: dayKey.format(d), label: dayLabel.format(d), value: 0 });
  }
  const index = new Map(days.map((d, i) => [d.key, i]));
  for (const r of reports) {
    const i = index.get(dayKey.format(r.createdAt));
    if (i !== undefined) days[i].value++;
  }

  const sortDesc = (m: Map<string, number>) => [...m].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);

  return {
    total: reports.length,
    done: byStatus.get("SELESAI") ?? 0,
    rejected: byStatus.get("DITOLAK") ?? 0,
    avgFirstResponseHours: avg(firstResponseHours),
    avgResolveHours: avg(resolveHours),
    slaRate: responded ? withinSla / responded : null,
    responded,
    avgRating: ratings._avg.score,
    ratingCount: ratings._count,
    byCategory: sortDesc(byCategory),
    byArea: sortDesc(byArea),
    byStatus: statuses.map((s) => ({ code: s.code, label: s.name, value: byStatus.get(s.code) ?? 0 })),
    daily: days.map(({ label, value }) => ({ label, value })),
  };
}

/** "2,5 jam" / "3,1 hari" */
export function formatDuration(hours: number | null) {
  if (hours === null) return "-";
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))} menit`;
  if (hours < 48) return `${hours.toLocaleString("id-ID", { maximumFractionDigits: 1 })} jam`;
  return `${(hours / 24).toLocaleString("id-ID", { maximumFractionDigits: 1 })} hari`;
}
