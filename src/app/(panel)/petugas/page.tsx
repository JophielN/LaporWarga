import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { isOverdue } from "@/lib/status";
import type { Prisma } from "@/generated/prisma/client";
import { Card, PageHeader, StatusBadge, formatDate } from "@/components/ui";

export const metadata: Metadata = { title: "Antrian laporan" };

const PAGE_SIZE = 30;

/** Tandai laporan yang melewati target respons (dihitung saat request). */
function markOverdue<T extends { createdAt: Date; status: { code: string }; category: { slaHours: number } }>(rows: T[]) {
  const now = Date.now();
  return rows.map((r) => ({ ...r, late: isOverdue(r.status.code, r.createdAt, r.category.slaHours, now) }));
}

function one(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v;
}

export default async function OfficerPage({ searchParams }: PageProps<"/petugas">) {
  const user = await requireUser("petugas", "admin");
  const sp = await searchParams;
  const status = one(sp.status) ?? "AKTIF";
  const mine = one(sp.saya) === "1";
  const page = Math.max(1, Number(one(sp.hal)) || 1);

  const statusFilter: Prisma.ReportWhereInput =
    status === "AKTIF" ? { status: { code: { in: ["DITERIMA", "DIVERIFIKASI", "DIPROSES"] } } } : status === "SEMUA" ? {} : { status: { code: status } };
  const where: Prisma.ReportWhereInput = { AND: [statusFilter, mine ? { assignedToId: user.id } : {}] };

  const [statuses, activeCount, mineCount, total, reports] = await Promise.all([
    prisma.reportStatus.findMany({
      orderBy: { order: "asc" },
      select: { code: true, name: true, _count: { select: { reports: true } } },
    }),
    prisma.report.count({ where: { status: { code: { in: ["DITERIMA", "DIVERIFIKASI", "DIPROSES"] } } } }),
    prisma.report.count({ where: { assignedToId: user.id, status: { code: { in: ["DITERIMA", "DIVERIFIKASI", "DIPROSES"] } } } }),
    prisma.report.count({ where }),
    prisma.report.findMany({
      where,
      // Laporan terbaru tampil paling atas di semua tab.
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        ticketCode: true,
        title: true,
        createdAt: true,
        isAnonymous: true,
        isPublic: true,
        user: { select: { name: true } },
        category: { select: { name: true, slaHours: true, isSensitive: true } },
        area: { select: { name: true } },
        status: { select: { code: true, name: true } },
        assignedTo: { select: { id: true, name: true } },
        _count: { select: { upvotes: true } },
      },
    }),
  ]);

  const href = (s: string, m = mine, hal = 1) => {
    const p = new URLSearchParams();
    if (s !== "AKTIF") p.set("status", s);
    if (m) p.set("saya", "1");
    if (hal > 1) p.set("hal", String(hal));
    const q = p.toString();
    return q ? `/petugas?${q}` : "/petugas";
  };
  const tabs = [
    { code: "AKTIF", name: "Perlu tindakan", count: activeCount },
    ...statuses.map((s) => ({ code: s.code, name: s.name, count: s._count.reports })),
    { code: "SEMUA", name: "Semua", count: statuses.reduce((a, s) => a + s._count.reports, 0) },
  ];
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    // Untuk admin halaman ini tampil di dalam panel admin (lihat layout.tsx), jadi jaraknya ikut panel.
    <main className={`aui-stagger ${user.role === "admin" ? "pb-10" : "mx-auto max-w-6xl px-4 py-10"}`}>
      <PageHeader
        title="Antrian laporan"
        subtitle={`${user.name} (${user.roleLabel}). ${mineCount} laporan aktif ditugaskan ke kamu.`}
        action={
          <Link
            href={href(status, !mine)}
            className={`rounded-xl border px-4 py-2.5 text-sm font-semibold ${mine ? "border-brand-500 bg-brand-50 text-brand-800" : "border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-50"}`}
          >
            {mine ? "✓ Hanya tugas saya" : "Hanya tugas saya"}
          </Link>
        }
      />

      <nav className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1" aria-label="Filter status">
        {tabs.map((t) => {
          const active = t.code === status;
          return (
            <Link
              key={t.code}
              href={href(t.code)}
              aria-current={active ? "page" : undefined}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium ring-1 ring-inset ${
                active ? "bg-neutral-900 text-white ring-neutral-900" : "bg-white text-neutral-700 ring-neutral-200 hover:bg-neutral-50"
              }`}
            >
              {t.name} <span className={active ? "text-white/70" : "text-neutral-400"}>{t.count}</span>
            </Link>
          );
        })}
      </nav>

      <Card className="overflow-x-auto">
        <table className="w-full min-w-[820px] text-left text-sm">
          <thead className="border-b border-black/5 text-xs uppercase tracking-wide text-neutral-500">
            <tr>
              <th className="px-4 py-3 font-semibold">Tiket</th>
              <th className="px-4 py-3 font-semibold">Laporan</th>
              <th className="px-4 py-3 font-semibold">Pelapor</th>
              <th className="px-4 py-3 font-semibold">Petugas</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 text-right font-semibold">Masuk</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/5">
            {reports.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center text-neutral-500">Tidak ada laporan di filter ini.</td>
              </tr>
            )}
            {markOverdue(reports).map((r) => {
              const late = r.late;
              return (
                <tr key={r.id} className={late ? "bg-red-50/40 hover:bg-red-50" : "hover:bg-neutral-50"}>
                  <td className="px-4 py-3 font-mono text-xs text-neutral-600">{r.ticketCode}</td>
                  <td className="px-4 py-3">
                    <Link href={`/laporan/${r.ticketCode}`} className="font-medium text-neutral-900 hover:text-brand-700 hover:underline">
                      {r.title}
                    </Link>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-neutral-500">
                      {r.category.name}, {r.area?.name ?? "-"}, {r._count.upvotes} dukungan
                      {late && <span className="rounded bg-red-100 px-1.5 py-0.5 font-semibold text-red-700">Lewat {r.category.slaHours} jam</span>}
                      {!r.isPublic && <span className="rounded bg-neutral-200 px-1.5 py-0.5 font-semibold text-neutral-700">Disembunyikan</span>}
                      {r.category.isSensitive && <span className="rounded bg-amber-100 px-1.5 py-0.5 font-semibold text-amber-800">Sensitif</span>}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-neutral-700">{r.isAnonymous ? `${r.user.name} (anonim)` : r.user.name}</td>
                  <td className="px-4 py-3 text-neutral-700">
                    {r.assignedTo ? (r.assignedTo.id === user.id ? <span className="font-medium text-brand-700">Saya</span> : r.assignedTo.name) : <span className="text-neutral-400">Belum ada</span>}
                  </td>
                  <td className="px-4 py-3"><StatusBadge code={r.status.code} name={r.status.name} /></td>
                  <td className="px-4 py-3 text-right text-neutral-500">{formatDate(r.createdAt)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>

      {pages > 1 && (
        <nav className="mt-4 flex items-center justify-between text-sm" aria-label="Halaman">
          {page > 1 ? <Link href={href(status, mine, page - 1)} className="font-semibold text-brand-700">← Sebelumnya</Link> : <span />}
          <span className="text-neutral-500">Halaman {page} dari {pages}</span>
          {page < pages ? <Link href={href(status, mine, page + 1)} className="font-semibold text-brand-700">Berikutnya →</Link> : <span />}
        </nav>
      )}
    </main>
  );
}
