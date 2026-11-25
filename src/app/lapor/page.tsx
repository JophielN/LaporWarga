import type { Metadata } from "next";
import { requireUser } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { ReportForm } from "@/components/report-form";

export const metadata: Metadata = { title: "Buat laporan" };

export default async function NewReportPage() {
  await requireUser("warga");

  const [categories, areas] = await Promise.all([
    prisma.category.findMany({
      where: { isActive: true },
      orderBy: { id: "asc" },
      select: { id: true, name: true, icon: true, description: true },
    }),
    prisma.area.findMany({ where: { type: "KELURAHAN" }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 sm:py-10">
      <h1 className="text-2xl font-bold tracking-tight text-neutral-900">Buat laporan</h1>
      <p className="mb-6 mt-1 text-neutral-600">Laporan lengkap dengan foto dan lokasi lebih cepat ditindaklanjuti.</p>
      <ReportForm categories={categories} areas={areas} />
    </main>
  );
}
