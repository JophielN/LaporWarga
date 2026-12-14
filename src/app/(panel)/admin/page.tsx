import type { Metadata } from "next";
import type { CSSProperties } from "react";
import Link from "next/link";
import { requireUser } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { getStats } from "@/lib/stats";
import { BarList, DailyColumns, KpiTile } from "@/components/charts";
import { STATUS_COLOR } from "@/lib/geo";
import { Card, PageHeader, StatusBadge, formatDate } from "@/components/ui";
import { Duration, Num } from "@/components/kpi-number";
import { TextReveal } from "@/components/affectui/text-reveal";
import { Avatar } from "@/components/affectui/avatar";
import { EmptyState } from "@/components/affectui/empty-state";

export const metadata: Metadata = { title: "Dashboard Admin" };

/** Angka yang berputar seperti odometer (affectUI Number Ticker). null tampil sebagai "–". */
const ACTIVE = ["DITERIMA", "DIVERIFIKASI", "DIPROSES"];

export default async function AdminPage() {
  await requireUser("admin");

  const [s, activeUsers, needAction, latestReports, latestUsers] = await Promise.all([
    getStats(),
    prisma.user.count({ where: { isActive: true } }),
    prisma.report.count({ where: { status: { code: { in: ACTIVE } } } }),
    prisma.report.findMany({
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 5,
      select: {
        id: true, ticketCode: true, title: true, createdAt: true,
        category: { select: { name: true } },
        status: { select: { code: true, name: true } },
      },
    }),
    prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      take: 5,
      select: { id: true, name: true, email: true, isActive: true, createdAt: true, role: { select: { label: true } } },
    }),
  ]);

  return (
    <main className="pb-10">
      <PageHeader
        title={<TextReveal as="span" text="Dashboard" duration={500} />}
        subtitle={<TextReveal as="span" text="Ringkasan laporan warga dan pengguna." duration={500} delay={80} />}
        action={<Link href="/petugas" className="rounded-xl border border-neutral-200 bg-white px-4 py-2.5 text-sm font-semibold text-neutral-700 hover:bg-neutral-50">Lihat antrian laporan</Link>}
      />

      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-neutral-500">Ringkasan laporan</h2>
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-3">
        <KpiTile index={0} label="Total laporan" value={<Num value={s.total} />} hint={`${s.rejected} ditolak`} />
        <KpiTile index={1} label="Perlu tindakan" value={<Num value={needAction} />} hint="diterima, diverifikasi, atau diproses" />
        <KpiTile index={2} label="Selesai ditangani" value={<Num value={s.total ? s.done / s.total : null} percent />} hint={`${s.done} dari ${s.total} laporan`} />
        <KpiTile index={3} label="Rata-rata respons pertama" value={<Duration hours={s.avgFirstResponseHours} />} hint={`dari ${s.responded} laporan yang sudah direspons`} />
        <KpiTile index={4} label="Direspons dalam target" value={<Num value={s.slaRate} percent />} hint="sesuai target jam per kategori" />
        <KpiTile
          index={5}
          label="Kepuasan pelapor"
          value={s.avgRating === null ? "-" : <><Num value={s.avgRating} decimals={1} />/5</>}
          hint={`${s.ratingCount} penilaian, ${activeUsers} pengguna aktif`}
        />
      </div>

      <div className="aui-rise mb-8 grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]" style={{ "--i": 6 } as CSSProperties}>
        <DailyColumns title="Laporan masuk per hari (30 hari terakhir)" rows={s.daily} />
        <BarList title="Per status" rows={s.byStatus.map((r) => ({ label: r.label, value: r.value, color: STATUS_COLOR[r.code] }))} />
      </div>

      <div className="aui-rise grid gap-6 xl:grid-cols-2" style={{ "--i": 7 } as CSSProperties}>
        <section>
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-neutral-500">Laporan terbaru</h2>
            <Link href="/admin/data/reports" className="text-sm font-semibold text-brand-700 hover:underline">Lihat semua</Link>
          </div>
          <Card className="overflow-hidden">
            <ul className="divide-y divide-black/5">
              {latestReports.length === 0 && (
                <li className="p-4">
                  <EmptyState bare title="Belum ada laporan" text="Laporan baru dari warga akan muncul di sini." />
                </li>
              )}
              {latestReports.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <Link href={`/laporan/${r.ticketCode}`} className="block truncate text-sm font-medium text-neutral-900 hover:text-brand-700 hover:underline">
                      {r.title}
                    </Link>
                    <p className="truncate text-xs text-neutral-500">
                      <span className="font-mono">{r.ticketCode}</span>, {r.category.name}, {formatDate(r.createdAt)}
                    </p>
                  </div>
                  <StatusBadge code={r.status.code} name={r.status.name} />
                </li>
              ))}
            </ul>
          </Card>
        </section>

        <section>
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-neutral-500">Pengguna terbaru</h2>
            <Link href="/admin/pengguna" className="text-sm font-semibold text-brand-700 hover:underline">Kelola</Link>
          </div>
          <Card className="overflow-hidden">
            <ul className="divide-y divide-black/5">
              {latestUsers.map((u) => (
                <li key={u.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <Avatar name={u.name} seed={String(u.id)} size={32} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-neutral-900">{u.name}</p>
                    <p className="truncate text-xs text-neutral-500">{u.email}, {u.role.label}</p>
                  </div>
                  <div className="shrink-0 text-right text-xs">
                    <p className={u.isActive ? "text-brand-700" : "text-red-600"}>{u.isActive ? "Aktif" : "Nonaktif"}</p>
                    <p className="text-neutral-500">{formatDate(u.createdAt)}</p>
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        </section>
      </div>
    </main>
  );
}
