import type { Metadata } from "next";
import { requireUser } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { Card, ComingSoon, PageHeader, StatusBadge, formatDate } from "@/components/ui";

export const metadata: Metadata = { title: "Laporan Saya" };

export default async function MyReportsPage() {
  const user = await requireUser("warga");

  const reports = await prisma.report.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      ticketCode: true,
      title: true,
      address: true,
      createdAt: true,
      category: { select: { name: true, icon: true } },
      area: { select: { name: true } },
      status: { select: { code: true, name: true } },
    },
  });

  return (
    <main className="mx-auto max-w-4xl px-4 py-10">
      <PageHeader
        title={`Halo, ${user.name.split(" ")[0]}`}
        subtitle={`Kamu punya ${reports.length} laporan.`}
        action={<ComingSoon>+ Buat laporan</ComingSoon>}
      />

      {reports.length === 0 ? (
        <Card className="p-10 text-center">
          <p className="text-lg font-semibold text-neutral-900">Belum ada laporan</p>
          <p className="mt-1 text-neutral-600">Form laporan dengan foto dan peta hadir di Tahap 2.</p>
        </Card>
      ) : (
        <ul className="space-y-3">
          {reports.map((r) => (
            <li key={r.id}>
              <Card className="flex flex-wrap items-start justify-between gap-3 p-5">
                <div className="min-w-0">
                  <p className="font-mono text-xs text-neutral-500">{r.ticketCode}</p>
                  <h2 className="mt-1 font-semibold text-neutral-900">{r.title}</h2>
                  <p className="mt-1 text-sm text-neutral-600">
                    <span aria-hidden>{r.category.icon}</span> {r.category.name} · {r.area?.name ?? "Tanpa wilayah"}
                    {r.address ? ` · ${r.address}` : ""}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <StatusBadge code={r.status.code} name={r.status.name} />
                  <p className="text-xs text-neutral-500">{formatDate(r.createdAt)}</p>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
