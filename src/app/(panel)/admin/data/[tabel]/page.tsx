import type { Metadata } from "next";
import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { findAdminTable, type AdminTableSlug } from "@/lib/admin-tables";
import { Card, PageHeader, StatusBadge, formatDate } from "@/components/ui";
import { TextReveal } from "@/components/affectui/text-reveal";
import { Avatar } from "@/components/affectui/avatar";
import { EmptyState } from "@/components/affectui/empty-state";

const LIMIT = 100;

type Cell = ReactNode;
type TableData = { columns: string[]; rows: Cell[][]; total: number };

const yes = (v: boolean, on = "Ya", off = "Tidak") => (
  <span className={v ? "text-brand-700" : "text-neutral-500"}>{v ? on : off}</span>
);
const ticket = (code: string) => (
  <Link href={`/laporan/${code}`} className="whitespace-nowrap font-mono text-xs text-brand-700 hover:underline">{code}</Link>
);
const person = (id: number, name: string) => (
  <span className="flex items-center gap-2 whitespace-nowrap">
    <Avatar name={name} seed={String(id)} size={24} />
    {name}
  </span>
);
const muted = (v: ReactNode) => <span className="text-neutral-400">{v}</span>;
const clip = (v: string | null | undefined, n = 80) => (v ? (v.length > n ? v.slice(0, n) + "…" : v) : muted("-"));

/** Ambil isi satu tabel (paling baru dulu), tanpa kolom rahasia seperti hash password. */
async function loadTable(slug: AdminTableSlug): Promise<TableData> {
  switch (slug) {
    case "roles": {
      const rows = await prisma.role.findMany({ orderBy: { id: "asc" }, select: { id: true, name: true, label: true, _count: { select: { users: true } } } });
      return { columns: ["ID", "Nama", "Label", "Jumlah pengguna"], total: rows.length, rows: rows.map((r) => [r.id, <code key="n">{r.name}</code>, r.label, r._count.users]) };
    }
    case "users": {
      const [total, rows] = await Promise.all([
        prisma.user.count(),
        prisma.user.findMany({
          orderBy: { createdAt: "desc" }, take: LIMIT,
          select: { id: true, name: true, email: true, phone: true, isActive: true, createdAt: true, role: { select: { label: true } }, area: { select: { name: true } } },
        }),
      ]);
      return {
        columns: ["ID", "Nama", "Email", "Telepon", "Peran", "Wilayah", "Status", "Terdaftar"], total,
        rows: rows.map((u) => [u.id, person(u.id, u.name), u.email, u.phone ?? muted("-"), u.role.label, u.area?.name ?? muted("-"), yes(u.isActive, "Aktif", "Nonaktif"), formatDate(u.createdAt)]),
      };
    }
    case "areas": {
      const rows = await prisma.area.findMany({ orderBy: [{ type: "asc" }, { name: "asc" }], select: { id: true, name: true, type: true, parent: { select: { name: true } }, _count: { select: { reports: true, users: true } } } });
      return {
        columns: ["ID", "Nama", "Jenis", "Induk", "Laporan", "Warga"], total: rows.length,
        rows: rows.map((a) => [a.id, a.name, a.type.toLowerCase(), a.parent?.name ?? muted("-"), a._count.reports, a._count.users]),
      };
    }
    case "agencies": {
      const rows = await prisma.agency.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, contact: true, _count: { select: { categories: true } } } });
      return { columns: ["ID", "Nama", "Kontak", "Kategori"], total: rows.length, rows: rows.map((a) => [a.id, a.name, a.contact ?? muted("-"), a._count.categories]) };
    }
    case "categories": {
      const rows = await prisma.category.findMany({
        orderBy: { name: "asc" },
        select: { id: true, name: true, slug: true, slaHours: true, isSensitive: true, isActive: true, agency: { select: { name: true } }, _count: { select: { reports: true } } },
      });
      return {
        columns: ["ID", "Nama", "Slug", "Dinas", "Target (jam)", "Sensitif", "Aktif", "Laporan"], total: rows.length,
        rows: rows.map((c) => [c.id, c.name, <code key="s">{c.slug}</code>, c.agency?.name ?? muted("-"), c.slaHours, yes(c.isSensitive), yes(c.isActive), c._count.reports]),
      };
    }
    case "report_statuses": {
      const rows = await prisma.reportStatus.findMany({ orderBy: { order: "asc" }, select: { id: true, code: true, name: true, order: true, _count: { select: { reports: true } } } });
      return {
        columns: ["ID", "Urutan", "Kode", "Nama", "Laporan"], total: rows.length,
        rows: rows.map((s) => [s.id, s.order, <code key="c">{s.code}</code>, <StatusBadge key="b" code={s.code} name={s.name} />, s._count.reports]),
      };
    }
    case "reports": {
      const [total, rows] = await Promise.all([
        prisma.report.count(),
        prisma.report.findMany({
          orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: LIMIT,
          select: {
            id: true, ticketCode: true, title: true, isAnonymous: true, isPublic: true, createdAt: true,
            user: { select: { name: true } }, assignedTo: { select: { name: true } }, category: { select: { name: true } },
            area: { select: { name: true } }, status: { select: { code: true, name: true } },
          },
        }),
      ]);
      return {
        columns: ["Tiket", "Judul", "Kategori", "Wilayah", "Pelapor", "Petugas", "Status", "Publik", "Masuk"], total,
        rows: rows.map((r) => [
          ticket(r.ticketCode), clip(r.title, 50), r.category.name, r.area?.name ?? muted("-"),
          r.isAnonymous ? `${r.user.name} (anonim)` : r.user.name, r.assignedTo?.name ?? muted("Belum ada"),
          <StatusBadge key="s" code={r.status.code} name={r.status.name} />, yes(r.isPublic), formatDate(r.createdAt),
        ]),
      };
    }
    case "report_photos": {
      const [total, rows] = await Promise.all([
        prisma.reportPhoto.count(),
        prisma.reportPhoto.findMany({
          orderBy: { createdAt: "desc" }, take: LIMIT,
          select: { id: true, url: true, kind: true, createdAt: true, report: { select: { ticketCode: true } }, uploadedBy: { select: { name: true } } },
        }),
      ]);
      return {
        columns: ["ID", "Laporan", "Jenis", "Foto", "Diunggah oleh", "Tanggal"], total,
        rows: rows.map((p) => [
          p.id, ticket(p.report.ticketCode), p.kind.toLowerCase(),
          <a key="u" href={p.url} target="_blank" rel="noreferrer" className="text-brand-700 hover:underline">Buka</a>,
          p.uploadedBy.name, formatDate(p.createdAt),
        ]),
      };
    }
    case "status_histories": {
      const [total, rows] = await Promise.all([
        prisma.statusHistory.count(),
        prisma.statusHistory.findMany({
          orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: LIMIT,
          select: {
            id: true, note: true, createdAt: true, report: { select: { ticketCode: true } }, changedBy: { select: { name: true } },
            fromStatus: { select: { code: true, name: true } }, toStatus: { select: { code: true, name: true } },
          },
        }),
      ]);
      return {
        columns: ["ID", "Laporan", "Dari", "Menjadi", "Oleh", "Catatan", "Tanggal"], total,
        rows: rows.map((h) => [
          h.id, ticket(h.report.ticketCode),
          h.fromStatus ? <StatusBadge key="f" code={h.fromStatus.code} name={h.fromStatus.name} /> : muted("Baru"),
          <StatusBadge key="t" code={h.toStatus.code} name={h.toStatus.name} />, h.changedBy.name, clip(h.note), formatDate(h.createdAt),
        ]),
      };
    }
    case "comments": {
      const [total, rows] = await Promise.all([
        prisma.comment.count(),
        prisma.comment.findMany({ orderBy: { createdAt: "desc" }, take: LIMIT, select: { id: true, body: true, createdAt: true, report: { select: { ticketCode: true } }, user: { select: { name: true } } } }),
      ]);
      return { columns: ["ID", "Laporan", "Penulis", "Isi", "Tanggal"], total, rows: rows.map((c) => [c.id, ticket(c.report.ticketCode), c.user.name, clip(c.body), formatDate(c.createdAt)]) };
    }
    case "upvotes": {
      const [total, rows] = await Promise.all([
        prisma.upvote.count(),
        prisma.upvote.findMany({ orderBy: { createdAt: "desc" }, take: LIMIT, select: { createdAt: true, report: { select: { ticketCode: true, title: true } }, user: { select: { name: true } } } }),
      ]);
      return { columns: ["Laporan", "Judul", "Pendukung", "Tanggal"], total, rows: rows.map((u) => [ticket(u.report.ticketCode), clip(u.report.title, 50), u.user.name, formatDate(u.createdAt)]) };
    }
    case "ratings": {
      const [total, rows] = await Promise.all([
        prisma.rating.count(),
        prisma.rating.findMany({ orderBy: { createdAt: "desc" }, take: LIMIT, select: { id: true, score: true, review: true, createdAt: true, report: { select: { ticketCode: true } }, user: { select: { name: true } } } }),
      ]);
      return {
        columns: ["ID", "Laporan", "Pelapor", "Nilai", "Ulasan", "Tanggal"], total,
        rows: rows.map((r) => [r.id, ticket(r.report.ticketCode), r.user.name, <span key="s" aria-label={`${r.score} dari 5`}>{"★".repeat(r.score)}{muted("★".repeat(5 - r.score))}</span>, clip(r.review), formatDate(r.createdAt)]),
      };
    }
    case "notifications": {
      const [total, rows] = await Promise.all([
        prisma.notification.count(),
        prisma.notification.findMany({
          orderBy: { createdAt: "desc" }, take: LIMIT,
          select: { id: true, title: true, isRead: true, createdAt: true, user: { select: { name: true } }, report: { select: { ticketCode: true } } },
        }),
      ]);
      return {
        columns: ["ID", "Penerima", "Judul", "Laporan", "Dibaca", "Tanggal"], total,
        rows: rows.map((n) => [n.id, n.user.name, clip(n.title, 60), n.report ? ticket(n.report.ticketCode) : muted("-"), yes(n.isRead, "Sudah", "Belum"), formatDate(n.createdAt)]),
      };
    }
  }
}

export async function generateMetadata({ params }: PageProps<"/admin/data/[tabel]">): Promise<Metadata> {
  const { tabel } = await params;
  return { title: `${findAdminTable(tabel)?.label ?? "Data"} (admin)` };
}

export default async function AdminTablePage({ params }: PageProps<"/admin/data/[tabel]">) {
  await requireUser("admin");
  const { tabel } = await params;
  const table = findAdminTable(tabel);
  if (!table) notFound();

  const data = await loadTable(table.slug);
  const shown = data.rows.length;

  return (
    <main className="pb-10">
      <PageHeader
        title={<TextReveal as="span" text={table.label} duration={500} />}
        subtitle={`Tabel ${table.slug}, ${data.total} baris${shown < data.total ? `, menampilkan ${shown} terbaru` : ""}.`}
      />
      <Card className="aui-rise overflow-x-auto" style={{ "--i": 1 } as CSSProperties}>
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-black/5 text-xs uppercase tracking-wide text-neutral-500">
            <tr>
              {data.columns.map((c) => (
                <th key={c} className="whitespace-nowrap px-4 py-3 font-semibold">{c}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-black/5">
            {data.rows.length === 0 && (
              <tr>
                <td colSpan={data.columns.length} className="p-6">
                  <EmptyState title="Tabel ini masih kosong" text={`Belum ada baris di tabel ${table.slug}.`} />
                </td>
              </tr>
            )}
            {data.rows.map((row, i) => (
              <tr key={i} className="hover:bg-neutral-50">
                {row.map((cell, j) => (
                  <td key={j} className="px-4 py-3 text-neutral-700">{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </main>
  );
}
