import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { CreateStaffForm, UserRowForm } from "@/components/admin-forms";
import { Card, PageHeader, formatDate } from "@/components/ui";

export const metadata: Metadata = { title: "Pengguna (admin)" };

const ROLE_TABS = [
  { key: "", label: "Semua" },
  { key: "warga", label: "Warga" },
  { key: "petugas", label: "Petugas" },
  { key: "admin", label: "Admin" },
];

function one(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v;
}

export default async function AdminUsersPage({ searchParams }: PageProps<"/admin/pengguna">) {
  const me = await requireUser("admin");
  const sp = await searchParams;
  const role = one(sp.peran) ?? "";
  const q = (one(sp.q) ?? "").trim().slice(0, 80);

  const where: Prisma.UserWhereInput = {
    AND: [
      role ? { role: { name: role } } : {},
      q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }] } : {},
    ],
  };

  const [users, areas] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true,
        name: true,
        email: true,
        isActive: true,
        createdAt: true,
        role: { select: { name: true, label: true } },
        area: { select: { name: true } },
        _count: { select: { reports: true, assignedReports: true } },
      },
    }),
    prisma.area.findMany({ where: { type: { in: ["KECAMATAN", "KELURAHAN"] } }, orderBy: [{ type: "asc" }, { name: "asc" }], select: { id: true, name: true } }),
  ]);

  return (
    <main className="aui-stagger pb-10">
      <PageHeader title="Pengguna" subtitle="Buat akun petugas, ubah peran, atau nonaktifkan akun." />

      <Card className="mb-8 p-5">
        <h2 className="mb-4 font-semibold text-neutral-900">Buat akun petugas / admin</h2>
        <CreateStaffForm areas={areas} />
      </Card>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <nav className="flex gap-1" aria-label="Filter peran">
          {ROLE_TABS.map((t) => (
            <Link
              key={t.key}
              href={t.key ? `/admin/pengguna?peran=${t.key}` : "/admin/pengguna"}
              className={`rounded-full px-3 py-1.5 text-sm font-medium ring-1 ring-inset ${role === t.key ? "bg-neutral-900 text-white ring-neutral-900" : "bg-white text-neutral-700 ring-neutral-200"}`}
            >
              {t.label}
            </Link>
          ))}
        </nav>
        <form method="get" className="flex gap-2">
          {role && <input type="hidden" name="peran" value={role} />}
          <input name="q" defaultValue={q} placeholder="Cari nama atau email…" aria-label="Cari pengguna" className="rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-sm" />
        </form>
      </div>

      <Card className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-black/5 text-xs uppercase tracking-wide text-neutral-500">
            <tr>
              <th className="px-4 py-3 font-semibold">Pengguna</th>
              <th className="px-4 py-3 font-semibold">Wilayah</th>
              <th className="px-4 py-3 font-semibold">Aktivitas</th>
              <th className="px-4 py-3 font-semibold">Terdaftar</th>
              <th className="px-4 py-3 text-right font-semibold">Peran & status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/5">
            {users.map((u) => (
              <tr key={`${u.id}-${u.role.name}-${u.isActive}`} className={u.isActive ? "" : "bg-neutral-50 text-neutral-500"}>
                <td className="px-4 py-3">
                  <p className="font-medium text-neutral-900">{u.name}</p>
                  <p className="text-xs text-neutral-500">{u.email}</p>
                </td>
                <td className="px-4 py-3 text-neutral-600">{u.area?.name ?? "-"}</td>
                <td className="px-4 py-3 text-xs text-neutral-600">
                  {u._count.reports} laporan dibuat
                  {u.role.name !== "warga" && <><br />{u._count.assignedReports} ditugaskan</>}
                </td>
                <td className="px-4 py-3 text-neutral-500">{formatDate(u.createdAt)}</td>
                <td className="px-4 py-3">
                  <UserRowForm user={{ id: u.id, role: u.role.name, isActive: u.isActive }} isSelf={u.id === me.id} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </main>
  );
}
