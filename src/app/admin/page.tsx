import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { Card, PageHeader, formatDate } from "@/components/ui";

export const metadata: Metadata = { title: "Dashboard Admin" };

export default async function AdminPage() {
  await requireUser("admin");

  const [counts, users] = await Promise.all([
    Promise.all([
      prisma.role.count(),
      prisma.user.count(),
      prisma.area.count(),
      prisma.agency.count(),
      prisma.category.count(),
      prisma.reportStatus.count(),
      prisma.report.count(),
      prisma.reportPhoto.count(),
      prisma.statusHistory.count(),
      prisma.comment.count(),
      prisma.upvote.count(),
      prisma.rating.count(),
      prisma.notification.count(),
    ]),
    prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      take: 20,
      select: { id: true, name: true, email: true, isActive: true, createdAt: true, role: { select: { label: true } } },
    }),
  ]);

  const tables = [
    "roles", "users", "areas", "agencies", "categories", "report_statuses", "reports",
    "report_photos", "status_histories", "comments", "upvotes", "ratings", "notifications",
  ];

  return (
    <main className="mx-auto max-w-6xl px-4 py-10">
      <PageHeader
        title="Dashboard Admin"
        subtitle="Ringkasan isi database. Kelola kategori, wilayah, dan moderasi hadir di Tahap 3."
        action={<Link href="/petugas" className="rounded-xl border border-neutral-200 bg-white px-4 py-2.5 text-sm font-semibold text-neutral-700 hover:bg-neutral-50">Lihat antrian laporan</Link>}
      />

      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-neutral-500">Tabel database ({tables.length})</h2>
      <div className="mb-10 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        {tables.map((t, i) => (
          <Card key={t} className="p-4">
            <p className="truncate font-mono text-xs text-neutral-500" title={t}>{t}</p>
            <p className="mt-1 text-2xl font-bold text-neutral-900">{counts.at(i)}</p>
          </Card>
        ))}
      </div>

      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-neutral-500">Pengguna terbaru</h2>
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-black/5 text-xs uppercase tracking-wide text-neutral-500">
            <tr>
              <th className="px-4 py-3 font-semibold">Nama</th>
              <th className="px-4 py-3 font-semibold">Email</th>
              <th className="px-4 py-3 font-semibold">Peran</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 text-right font-semibold">Terdaftar</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/5">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="px-4 py-3 font-medium text-neutral-900">{u.name}</td>
                <td className="px-4 py-3 text-neutral-600">{u.email}</td>
                <td className="px-4 py-3 text-neutral-700">{u.role.label}</td>
                <td className="px-4 py-3">
                  <span className={u.isActive ? "text-brand-700" : "text-red-600"}>{u.isActive ? "Aktif" : "Nonaktif"}</span>
                </td>
                <td className="px-4 py-3 text-right text-neutral-500">{formatDate(u.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </main>
  );
}
