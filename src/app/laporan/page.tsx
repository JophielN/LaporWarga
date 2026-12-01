import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { PUBLIC_REPORT_WHERE, reporterName } from "@/lib/reports";
import { getCurrentUser } from "@/lib/dal";
import type { Prisma } from "@/generated/prisma/client";
import type { MapPoint } from "@/lib/geo";
import { ReportsMap } from "@/components/map";
import { FeedUpvote, ShareButton } from "@/components/engagement";
import { ReportRow } from "@/components/report-row";
import { Card, SectionLabel, btn, field, timeAgo } from "@/components/ui";

export const metadata: Metadata = { title: "Laporan publik" };

const PAGE_SIZE = 20;

function one(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v;
}

type Params = { kategori: string; status: string; wilayah: string; q: string; urut: string; tampilan: string; hal?: number };

function hrefWith(base: Params, over: Partial<Params>) {
  const p = { ...base, hal: undefined, ...over };
  const params = new URLSearchParams();
  if (p.urut) params.set("urut", p.urut);
  if (p.tampilan) params.set("tampilan", p.tampilan);
  if (p.kategori) params.set("kategori", p.kategori);
  if (p.status) params.set("status", p.status);
  if (p.wilayah) params.set("wilayah", p.wilayah);
  if (p.q) params.set("q", p.q);
  if (p.hal && p.hal > 1) params.set("hal", String(p.hal));
  const s = params.toString();
  return s ? `/laporan?${s}` : "/laporan";
}

export default async function PublicReportsPage({ searchParams }: PageProps<"/laporan">) {
  const sp = await searchParams;
  const current: Params = {
    kategori: one(sp.kategori) ?? "",
    status: one(sp.status) ?? "",
    wilayah: one(sp.wilayah) ?? "",
    q: (one(sp.q) ?? "").trim().slice(0, 100),
    urut: one(sp.urut) === "populer" ? "populer" : "",
    tampilan: one(sp.tampilan) === "peta" ? "peta" : "",
  };
  const { kategori, status, wilayah, q, urut, tampilan } = current;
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

  const orderBy: Prisma.ReportOrderByWithRelationInput[] =
    urut === "populer" ? [{ upvotes: { _count: "desc" } }, { createdAt: "desc" }] : [{ createdAt: "desc" }];

  const [viewer, categories, statuses, areas, total, reports, points, topicCounts] = await Promise.all([
    getCurrentUser(),
    prisma.category.findMany({ where: { isActive: true, isSensitive: false }, orderBy: { id: "asc" }, select: { id: true, slug: true, name: true } }),
    prisma.reportStatus.findMany({ where: { code: { not: "DITOLAK" } }, orderBy: { order: "asc" }, select: { code: true, name: true } }),
    prisma.area.findMany({ where: { type: "KELURAHAN" }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.report.count({ where }),
    prisma.report.findMany({
      where,
      orderBy,
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        ticketCode: true,
        title: true,
        description: true,
        createdAt: true,
        isAnonymous: true,
        userId: true,
        user: { select: { name: true } },
        category: { select: { name: true, slug: true } },
        area: { select: { name: true } },
        status: { select: { code: true, name: true } },
        photos: { where: { kind: "LAPORAN" }, take: 4, orderBy: { id: "asc" }, select: { url: true } },
        _count: { select: { upvotes: true, comments: true } },
      },
    }),
    prisma.report.findMany({
      where: { AND: [where, { latitude: { not: null } }, { longitude: { not: null } }] },
      orderBy: { createdAt: "desc" },
      take: 300,
      select: { ticketCode: true, title: true, latitude: true, longitude: true, status: { select: { code: true, name: true } }, category: { select: { name: true } } },
    }),
    prisma.report.groupBy({ by: ["categoryId"], where: PUBLIC_REPORT_WHERE, _count: { _all: true } }),
  ]);

  // Laporan mana saja di halaman ini yang sudah didukung oleh pengunjung.
  const myUpvotes = viewer
    ? new Set(
        (
          await prisma.upvote.findMany({
            where: { userId: viewer.id, reportId: { in: reports.map((r) => r.id) } },
            select: { reportId: true },
          })
        ).map((u) => u.reportId),
      )
    : new Set<number>();

  const mapPoints: MapPoint[] = points.map((p) => ({
    ticketCode: p.ticketCode,
    title: p.title,
    lat: Number(p.latitude),
    lng: Number(p.longitude),
    statusCode: p.status.code,
    statusName: p.status.name,
    categoryName: p.category.name,
  }));

  const topics = topicCounts
    .map((t) => ({ category: categories.find((c) => c.id === t.categoryId), count: t._count._all }))
    .filter((t): t is { category: (typeof categories)[number]; count: number } => Boolean(t.category))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const filtered = Boolean(kategori || status || wilayah || q);
  const canReport = !viewer || viewer.role === "warga";
  const activeCategory = categories.find((c) => c.slug === kategori);
  const activeArea = areas.find((a) => String(a.id) === wilayah);

  const filterForm = (
    <form method="get" action="/laporan" className="space-y-2">
      {urut && <input type="hidden" name="urut" value={urut} />}
      {tampilan && <input type="hidden" name="tampilan" value={tampilan} />}
      {status && <input type="hidden" name="status" value={status} />}
      <div className="relative">
        <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-subtle" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <input name="q" defaultValue={q} placeholder="Cari judul atau nomor tiket" aria-label="Cari laporan" className={field({ size: "sm", className: "min-h-11 pl-10" })} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <select name="kategori" defaultValue={kategori} aria-label="Kategori" className={field({ size: "sm", className: "min-h-11" })}>
          <option value="">Semua kategori</option>
          {categories.map((c) => (
            <option key={c.slug} value={c.slug}>{c.name}</option>
          ))}
        </select>
        <select name="wilayah" defaultValue={wilayah} aria-label="Kelurahan" className={field({ size: "sm", className: "min-h-11" })}>
          <option value="">Semua kelurahan</option>
          {areas.map((a) => (
            <option key={a.id} value={a.id}>{a.name}</option>
          ))}
        </select>
      </div>
      <div className="flex gap-2">
        <button className={btn({ size: "sm", className: "flex-1" })}>Terapkan</button>
        {filtered && (
          <Link href={hrefWith(current, { kategori: "", status: "", wilayah: "", q: "" })} className={btn({ variant: "secondary", size: "sm" })}>
            Reset
          </Link>
        )}
      </div>
    </form>
  );

  const tabs = [
    { label: "Terbaru", href: hrefWith(current, { urut: "", tampilan: "" }), active: !urut && !tampilan, mobileOnly: false },
    { label: "Populer", href: hrefWith(current, { urut: "populer", tampilan: "" }), active: urut === "populer" && !tampilan, mobileOnly: false },
    { label: "Peta", href: hrefWith(current, { tampilan: "peta" }), active: tampilan === "peta", mobileOnly: true },
  ];

  const statusChips = [{ code: "", name: "Semua" }, ...statuses];

  return (
    <main className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] gap-8 px-4 pb-10 lg:grid-cols-[minmax(0,1fr)_320px]">
      {/* ---------- Daftar ---------- */}
      <section aria-labelledby="feed-title" className="min-w-0">
        <div className="flex items-end justify-between gap-4 pb-3 pt-8">
          <h1 id="feed-title" className="font-display text-4xl font-extrabold uppercase leading-none text-ink sm:text-5xl">
            Laporan warga
          </h1>
          <span className="pb-1 font-display text-[15px] font-semibold uppercase tracking-[0.08em] text-ink-muted">
            {total} laporan{filtered ? " sesuai filter" : ""}
          </span>
        </div>

        <div className="sticky top-16 z-20 -mx-4 border-y-2 border-ink bg-canvas px-4">
          <nav aria-label="Urutkan laporan" className="flex gap-6">
            {tabs.map((t) => (
              <Link
                key={t.label}
                href={t.href}
                aria-current={t.active ? "page" : undefined}
                className={`relative flex min-h-12 items-center font-display text-[17px] uppercase tracking-[0.08em] ${
                  t.active ? "font-bold text-ink after:absolute after:inset-x-0 after:bottom-0 after:h-1 after:bg-ink" : "font-medium text-ink-subtle hover:text-ink"
                } ${t.mobileOnly ? "lg:hidden" : ""}`}
              >
                {t.label}
              </Link>
            ))}
          </nav>
        </div>

        {/* Saring status */}
        <div className="-mx-4 flex gap-2 overflow-x-auto border-b border-ink px-4 py-3 [scrollbar-width:none]">
          {statusChips.map((s) => {
            const active = status === s.code;
            return (
              <Link
                key={s.code || "all"}
                href={hrefWith(current, { status: s.code })}
                aria-current={active ? "true" : undefined}
                className={`inline-flex min-h-9 shrink-0 items-center border-[1.5px] border-ink px-3 font-display text-[15px] font-semibold uppercase tracking-[0.06em] ${
                  active ? "bg-ink text-accent-400" : "text-ink hover:bg-ink/5"
                }`}
              >
                {s.name}
              </Link>
            );
          })}
        </div>

        {/* Pencarian & filter di HP; di layar lebar pindah ke kolom kanan */}
        <details className="group -mx-4 border-b border-ink lg:hidden" open={filtered || undefined}>
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-4 font-display text-[15px] font-bold uppercase tracking-[0.08em] text-ink [&::-webkit-details-marker]:hidden">
            <span className="inline-flex items-center gap-2">
              Cari dan saring
              {(activeCategory || activeArea || q) && (
                <span className="bg-accent-400 px-1.5 font-sans text-xs font-semibold normal-case tracking-normal text-ink">
                  {[q && `"${q}"`, activeCategory?.name, activeArea?.name].filter(Boolean).join(" · ")}
                </span>
              )}
            </span>
            <span className="text-lg transition-transform group-open:rotate-180" aria-hidden>
              ▾
            </span>
          </summary>
          <div className="px-4 pb-4">{filterForm}</div>
        </details>

        {tampilan === "peta" ? (
          <div className="-mx-4 h-[calc(100dvh-17rem)] min-h-96 border-b-2 border-ink">
            <ReportsMap points={mapPoints} />
          </div>
        ) : (
          <>
            {canReport && (
              <Link href="/lapor" className="-mx-4 flex items-center justify-between gap-4 border-b border-ink bg-accent-400 px-4 py-3 hover:bg-accent-500">
                <span className="text-[15px] font-semibold text-ink">Ada masalah di sekitarmu?</span>
                <span className="font-display text-[17px] font-bold uppercase tracking-[0.08em] text-ink">Lapor →</span>
              </Link>
            )}

            {reports.length === 0 ? (
              <div className="py-16 text-center">
                <p className="font-display text-2xl font-bold uppercase text-ink">Belum ada laporan di sini</p>
                <p className="mt-1 text-ink-muted">Coba ubah saringan atau kata kunci pencarian.</p>
                {filtered && (
                  <Link href="/laporan" className={btn({ variant: "secondary", size: "sm", className: "mt-4" })}>
                    Lihat semua laporan
                  </Link>
                )}
              </div>
            ) : (
              <ol className="-mx-4">
                {reports.map((r) => {
                  const href = `/laporan/${r.ticketCode}`;
                  return (
                    <li key={r.id}>
                      <ReportRow
                        href={href}
                        ticketCode={r.ticketCode}
                        title={r.title}
                        description={r.description}
                        status={r.status}
                        photoUrl={r.photos[0]?.url}
                        categorySlug={r.category.slug}
                        meta={
                          <>
                            <Link href={hrefWith(current, { kategori: r.category.slug })} className="relative z-10 font-semibold text-brand-700 hover:underline">
                              {r.category.name}
                            </Link>
                            {` · ${r.area?.name.replace(/^Kelurahan /, "") ?? "-"} · `}
                            <time dateTime={r.createdAt.toISOString()}>{timeAgo(r.createdAt)}</time>
                            {` · ${reporterName(r, viewer)}`}
                          </>
                        }
                        actions={
                          <>
                            <FeedUpvote
                              reportId={r.id}
                              count={r._count.upvotes}
                              active={myUpvotes.has(r.id)}
                              mode={!viewer ? "guest" : viewer.id === r.userId ? "owner" : "can-vote"}
                            />
                            <Link
                              href={`${href}#diskusi`}
                              aria-label={`${r._count.comments} komentar`}
                              className="inline-flex min-h-10 items-center gap-1.5 px-2 text-sm font-semibold text-ink-subtle hover:bg-ink/5 hover:text-ink"
                            >
                              <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden>
                                <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" />
                              </svg>
                              <span className="tabular-nums">{r._count.comments}</span>
                            </Link>
                            <ShareButton path={href} title={r.title} />
                          </>
                        }
                      />
                    </li>
                  );
                })}
              </ol>
            )}

            {pages > 1 && (
              <nav className="flex items-center justify-between gap-2 py-4 text-sm" aria-label="Halaman">
                {page > 1 ? (
                  <Link href={hrefWith(current, { hal: page - 1 })} className={btn({ variant: "secondary", size: "sm" })}>
                    ← Lebih baru
                  </Link>
                ) : (
                  <span />
                )}
                <span className="font-display text-[15px] font-semibold uppercase tracking-[0.08em] text-ink-muted">
                  Hal. {page} / {pages}
                </span>
                {page < pages ? (
                  <Link href={hrefWith(current, { hal: page + 1 })} className={btn({ variant: "secondary", size: "sm" })}>
                    Lebih lama →
                  </Link>
                ) : (
                  <span />
                )}
              </nav>
            )}
          </>
        )}
      </section>

      {/* ---------- Kolom kanan (layar lebar) ---------- */}
      <aside className="hidden lg:block">
        <div className="sticky top-20 space-y-5 pt-8">
          <Card className="p-4">
            <SectionLabel className="mb-3">Cari dan saring</SectionLabel>
            {filterForm}
          </Card>

          <Card className="overflow-hidden">
            <div className="flex items-center justify-between border-b-[1.5px] border-ink px-4 py-2.5">
              <SectionLabel>Peta laporan</SectionLabel>
              <span className="font-display text-sm font-semibold uppercase tracking-[0.08em] text-ink-subtle">{mapPoints.length} titik</span>
            </div>
            <div className="h-64">
              <ReportsMap points={mapPoints} />
            </div>
          </Card>

          {topics.length > 0 && (
            <Card>
              <SectionLabel className="border-b-[1.5px] border-ink px-4 py-2.5">Paling banyak dilaporkan</SectionLabel>
              <ol>
                {topics.map((t, i) => (
                  <li key={t.category.slug} className="border-b border-line-soft last:border-b-0">
                    <Link
                      href={hrefWith(current, { kategori: t.category.slug })}
                      className={`flex items-center gap-3 px-4 py-2.5 hover:bg-ink/5 ${kategori === t.category.slug ? "bg-accent-400" : ""}`}
                    >
                      <span className="font-display text-2xl font-extrabold text-ink-subtle">{i + 1}</span>
                      <span className="flex-1 font-semibold text-ink">{t.category.name}</span>
                      <span className="font-display text-sm font-semibold uppercase tracking-[0.06em] text-ink-muted">{t.count} laporan</span>
                    </Link>
                  </li>
                ))}
              </ol>
            </Card>
          )}
        </div>
      </aside>
    </main>
  );
}
