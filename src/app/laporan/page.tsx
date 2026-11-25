import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { PUBLIC_REPORT_WHERE, reporterName } from "@/lib/reports";
import { getCurrentUser } from "@/lib/dal";
import type { Prisma } from "@/generated/prisma/client";
import type { MapPoint } from "@/lib/geo";
import { ReportsMap } from "@/components/map";
import { Card, StatusBadge, formatDate } from "@/components/ui";

export const metadata: Metadata = { title: "Laporan publik" };

const PAGE_SIZE = 20;

function one(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v;
}

export default async function PublicReportsPage({ searchParams }: PageProps<"/laporan">) {
  const sp = await searchParams;
  const kategori = one(sp.kategori) ?? "";
  const status = one(sp.status) ?? "";
  const wilayah = one(sp.wilayah) ?? "";
  const q = (one(sp.q) ?? "").trim().slice(0, 100);
  const page = Math.max(1, Number(one(sp.hal)) || 1);

  const where: Prisma.ReportWhereInput = {
    AND: [
      PUBLIC_REPORT_WHERE,
      kategori ? { category: { slug: kategori } } : {},
      status ? { status: { code: status } } : {},
      wilayah && Number(wilayah) ? { areaId: Number(wilayah) } : {},
      q ? { OR: [{ title: { contains: q, mode: "insensitive" } }, { ticketCode: { equals: q.toUpperCase() } }] } : {},
    ],
  };

  const [viewer, categories, statuses, areas, total, reports, points] = await Promise.all([
    getCurrentUser(),
    prisma.category.findMany({ where: { isActive: true, isSensitive: false }, orderBy: { id: "asc" }, select: { slug: true, name: true } }),
    prisma.reportStatus.findMany({ where: { code: { not: "DITOLAK" } }, orderBy: { order: "asc" }, select: { code: true, name: true } }),
    prisma.area.findMany({ where: { type: "KELURAHAN" }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.report.count({ where }),
    prisma.report.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        ticketCode: true,
        title: true,
        createdAt: true,
        isAnonymous: true,
        userId: true,
        user: { select: { name: true } },
        category: { select: { name: true, icon: true } },
        area: { select: { name: true } },
        status: { select: { code: true, name: true } },
        photos: { where: { kind: "LAPORAN" }, take: 1, orderBy: { id: "asc" }, select: { url: true } },
        _count: { select: { upvotes: true } },
      },
    }),
    prisma.report.findMany({
      where: { AND: [where, { latitude: { not: null } }, { longitude: { not: null } }] },
      orderBy: { createdAt: "desc" },
      take: 300,
      select: { ticketCode: true, title: true, latitude: true, longitude: true, status: { select: { code: true, name: true } }, category: { select: { name: true } } },
    }),
  ]);

  const mapPoints: MapPoint[] = points.map((p) => ({
    ticketCode: p.ticketCode,
    title: p.title,
    lat: Number(p.latitude),
    lng: Number(p.longitude),
    statusCode: p.status.code,
    statusName: p.status.name,
    categoryName: p.category.name,
  }));

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const hrefFor = (n: number) => {
    const params = new URLSearchParams();
    if (kategori) params.set("kategori", kategori);
    if (status) params.set("status", status);
    if (wilayah) params.set("wilayah", wilayah);
    if (q) params.set("q", q);
    if (n > 1) params.set("hal", String(n));
    const s = params.toString();
    return s ? `/laporan?${s}` : "/laporan";
  };
  const filtered = Boolean(kategori || status || wilayah || q);
  const selectCls = "rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-100";

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:py-10">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900">Laporan warga</h1>
          <p className="mt-1 text-neutral-600">{total} laporan publik{filtered ? " sesuai filter" : ""}.</p>
        </div>
        {(!viewer || viewer.role === "warga") && (
          <Link href="/lapor" className="rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700">
            + Buat laporan
          </Link>
        )}
      </div>

      <form method="get" className="mb-6 grid gap-2 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr_auto]">
        <input name="q" defaultValue={q} placeholder="Cari judul atau nomor tiket…" aria-label="Cari" className={selectCls} />
        <select name="kategori" defaultValue={kategori} aria-label="Kategori" className={selectCls}>
          <option value="">Semua kategori</option>
          {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
        </select>
        <select name="status" defaultValue={status} aria-label="Status" className={selectCls}>
          <option value="">Semua status</option>
          {statuses.map((s) => <option key={s.code} value={s.code}>{s.name}</option>)}
        </select>
        <select name="wilayah" defaultValue={wilayah} aria-label="Kelurahan" className={selectCls}>
          <option value="">Semua kelurahan</option>
          {areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
        <div className="flex gap-2">
          <button className="flex-1 rounded-xl bg-neutral-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-neutral-700">Terapkan</button>
          {filtered && (
            <Link href="/laporan" className="rounded-xl border border-neutral-300 px-3 py-2.5 text-sm font-medium text-neutral-700 hover:bg-neutral-50">
              Reset
            </Link>
          )}
        </div>
      </form>

      <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
        <div className="order-2 space-y-3 lg:order-1">
          {reports.length === 0 ? (
            <Card className="p-10 text-center">
              <p className="font-semibold text-neutral-900">Tidak ada laporan</p>
              <p className="mt-1 text-sm text-neutral-600">Coba ubah filter atau kata kunci.</p>
            </Card>
          ) : (
            reports.map((r) => (
              <Link key={r.id} href={`/laporan/${r.ticketCode}`} className="block">
                <Card className="flex gap-4 p-3 transition hover:border-brand-200 hover:shadow-md">
                  <div className="size-20 shrink-0 overflow-hidden rounded-xl bg-neutral-100 sm:size-24">
                    {r.photos[0] ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={r.photos[0].url} alt="" className="size-full object-cover" />
                    ) : (
                      <span className="grid size-full place-items-center text-2xl" aria-hidden>{r.category.icon}</span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1 py-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-mono text-xs text-neutral-500">{r.ticketCode}</p>
                      <StatusBadge code={r.status.code} name={r.status.name} />
                    </div>
                    <h2 className="mt-1 line-clamp-2 font-semibold leading-snug text-neutral-900">{r.title}</h2>
                    <p className="mt-1 truncate text-xs text-neutral-500">
                      {r.category.name} · {r.area?.name ?? "-"} · {formatDate(r.createdAt)} · {reporterName(r, viewer)}
                      {r._count.upvotes > 0 ? ` · ${r._count.upvotes} dukungan` : ""}
                    </p>
                  </div>
                </Card>
              </Link>
            ))
          )}

          {pages > 1 && (
            <nav className="flex items-center justify-between pt-2 text-sm" aria-label="Halaman">
              {page > 1 ? <Link href={hrefFor(page - 1)} className="font-semibold text-brand-700">← Sebelumnya</Link> : <span />}
              <span className="text-neutral-500">Halaman {page} dari {pages}</span>
              {page < pages ? <Link href={hrefFor(page + 1)} className="font-semibold text-brand-700">Berikutnya →</Link> : <span />}
            </nav>
          )}
        </div>

        <div className="order-1 lg:order-2">
          <Card className="h-72 overflow-hidden sm:h-96 lg:sticky lg:top-24 lg:h-[calc(100vh-8rem)]">
            <ReportsMap points={mapPoints} />
          </Card>
        </div>
      </div>
    </main>
  );
}
