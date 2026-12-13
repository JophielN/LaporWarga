import type { Metadata } from "next";
import { requireUser } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { CreateAreaForm } from "@/components/admin-forms";
import { Card, PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Wilayah (admin)" };

export default async function AdminAreasPage() {
  await requireUser("admin");
  const areas = await prisma.area.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true, type: true, parentId: true, _count: { select: { reports: true, users: true } } },
  });

  const childrenOf = (id: number | null) => areas.filter((a) => a.parentId === id);
  const kecamatan = areas.filter((a) => a.type === "KECAMATAN");

  return (
    <main className="aui-stagger pb-10">
      <PageHeader title="Wilayah" subtitle="Kecamatan → kelurahan → RW. Kelurahan dipakai warga saat melapor." />

      <Card className="mb-8 p-5">
        <h2 className="mb-4 font-semibold text-neutral-900">Tambah wilayah</h2>
        <CreateAreaForm parents={areas.map((a) => ({ id: a.id, name: a.name, type: a.type }))} />
      </Card>

      <div className="space-y-4">
        {kecamatan.map((k) => (
          <Card key={k.id} className="p-5">
            <h2 className="font-semibold text-neutral-900">
              {k.name} <span className="text-sm font-normal text-neutral-500">({childrenOf(k.id).length} kelurahan)</span>
            </h2>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {childrenOf(k.id).map((kel) => (
                <li key={kel.id} className="rounded-xl border border-neutral-200 p-4">
                  <p className="font-medium text-neutral-900">{kel.name}</p>
                  <p className="text-xs text-neutral-500">{kel._count.reports} laporan</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {childrenOf(kel.id).map((rw) => (
                      <span key={rw.id} className="rounded-md bg-neutral-100 px-2 py-0.5 text-xs text-neutral-700">{rw.name}</span>
                    ))}
                    {childrenOf(kel.id).length === 0 && <span className="text-xs text-neutral-400">Belum ada RW</span>}
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </div>
    </main>
  );
}
