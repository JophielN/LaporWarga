import type { Metadata } from "next";
import { requireUser } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { CategoryForm } from "@/components/admin-forms";
import { Card, PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Kategori (admin)" };

export default async function AdminCategoriesPage() {
  await requireUser("admin");
  const [categories, agencies] = await Promise.all([
    prisma.category.findMany({ orderBy: { id: "asc" }, include: { _count: { select: { reports: true } } } }),
    prisma.agency.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);

  return (
    <main className="aui-stagger pb-10">
      <PageHeader title="Kategori laporan" subtitle="Atur kategori yang bisa dipilih warga, dinas penanggung jawab, dan target respons." />

      <Card className="mb-8 p-5">
        <h2 className="mb-4 font-semibold text-neutral-900">Tambah kategori</h2>
        <CategoryForm agencies={agencies} />
      </Card>

      <div className="space-y-3">
        {categories.map((c) => (
          <Card key={`${c.id}-${c.name}-${c.slaHours}-${c.isActive}-${c.isSensitive}`} className={`p-5 ${c.isActive ? "" : "opacity-70"}`}>
            <CategoryForm
              agencies={agencies}
              category={{
                id: c.id,
                name: c.name,
                icon: c.icon,
                description: c.description,
                agencyId: c.agencyId,
                slaHours: c.slaHours,
                isSensitive: c.isSensitive,
                isActive: c.isActive,
                reportCount: c._count.reports,
              }}
            />
          </Card>
        ))}
      </div>
    </main>
  );
}
