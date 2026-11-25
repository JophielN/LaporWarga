import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { Card, PageHeader, StatusBadge, formatDate } from "@/components/ui";

export const metadata: Metadata = { title: "Dashboard Petugas" };

export default async function OfficerPage() {
  const user = await requireUser("petugas", "admin");

  const [statuses, reports] = await Promise.all([
    prisma.reportStatus.findMany({
      orderBy: { order: "asc" },
      select: { code: true, name: true, _count: { select: { reports: true } } },
    }),
    prisma.report.findMany({
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        ticketCode: true,
        title: true,
        createdAt: true,
        isAnonymous: true,
        user: { select: { name: true } },
        category: { select: { name: true } },
        area: { select: { name: true } },
        status: { select: { code: true, name: true } },
        assignedTo: { select: { name: true } },
        _count: { select: { upvotes: true } },
      },
    }),
  ]);

  return (
    <main className="mx-auto max-w-6xl px-4 py-10">
      <PageHeader title="Antrian laporan" subtitle={`Masuk sebagai ${user.name} (${user.roleLabel}). Ubah status hadir di Tahap 3.`} />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
        {statuses.map((s) => (
          <Card key={s.code} className="p-4">
            <StatusBadge code={s.code} name={s.name} />
            <p className="mt-2 text-2xl font-bold text-neutral-900">{s._count.reports}</p>
          </Card>
        ))}
      </div>

      <Card className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-black/5 text-xs uppercase tracking-wide text-neutral-500">
            <tr>
              <th className="px-4 py-3 font-semibold">Tiket</th>
              <th className="px-4 py-3 font-semibold">Laporan</th>
              <th className="px-4 py-3 font-semibold">Pelapor</th>
              <th className="px-4 py-3 font-semibold">Petugas</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 text-right font-semibold">Tanggal</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/5">
            {reports.map((r) => (
              <tr key={r.id} className="hover:bg-neutral-50">
                <td className="px-4 py-3 font-mono text-xs text-neutral-600">{r.ticketCode}</td>
                <td className="px-4 py-3">
                  <Link href={`/laporan/${r.ticketCode}`} className="font-medium text-neutral-900 hover:text-brand-700 hover:underline">{r.title}</Link>
                  <p className="text-xs text-neutral-500">
                    {r.category.name} · {r.area?.name ?? "-"} · {r._count.upvotes} dukungan
                  </p>
                </td>
                <td className="px-4 py-3 text-neutral-700">{r.isAnonymous ? "Anonim" : r.user.name}</td>
                <td className="px-4 py-3 text-neutral-700">{r.assignedTo?.name ?? <span className="text-neutral-400">Belum ada</span>}</td>
                <td className="px-4 py-3"><StatusBadge code={r.status.code} name={r.status.name} /></td>
                <td className="px-4 py-3 text-right text-neutral-500">{formatDate(r.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </main>
  );
}
