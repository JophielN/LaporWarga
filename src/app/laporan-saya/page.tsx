import type { Metadata } from "next";
import { requireUser } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { Card, PageHeader, StatusBadge, formatDate } from "@/components/ui";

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
        action={
          <Link href="/lapor" className="rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700">
            + Buat laporan
          </Link>
        }
      />

      {reports.length === 0 ? (
        <Card className="p-10 text-center">
          <p className="text-lg font-semibold text-neutral-900">Belum ada laporan</p>
          <p className="mt-1 text-neutral-600">Lihat masalah di sekitarmu? Laporkan dengan foto dan lokasinya.</p>
          <Link href="/lapor" className="mt-4 inline-block rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700">
            Buat laporan pertama
          </Link>
        </Card>
      ) : (
        <ul className="space-y-3">
          {reports.map((r) => (
            <li key={r.id}>
              <Link href={`/laporan/${r.ticketCode}`} className="block">
              <Card className="flex flex-wrap items-start justify-between gap-3 p-5 transition hover:border-brand-200 hover:shadow-md">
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
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
