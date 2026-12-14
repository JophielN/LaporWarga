import type { CSSProperties } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Select } from "@/components/affectui/select";
import { prisma } from "@/lib/prisma";
import { PUBLIC_REPORT_WHERE, reporterName } from "@/lib/reports";
import { getCurrentUser } from "@/lib/dal";
import type { Prisma } from "@/generated/prisma/client";
import type { MapPoint } from "@/lib/geo";
import { ReportsMap } from "@/components/map";
import { FeedUpvote, ShareButton } from "@/components/engagement";
import { ReportPost } from "@/components/report-post";
import { Avatar, Card, SectionLabel, btn, field } from "@/components/ui";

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
        // Kabar terbaru dari petugas/admin, ditampilkan sebagai balasan di bawah laporan.
        history: {
          where: { changedBy: { role: { name: { in: ["petugas", "admin"] } } } },
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { note: true, createdAt: true, toStatus: { select: { code: true, name: true } }, changedBy: { select: { name: true, role: { select: { label: true } } } } },
        },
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
        <Select
          name="kategori"
          size="sm"
          aria-label="Kategori"
          defaultValue={kategori ?? ""}
          options={[{ value: "", label: "Semua kategori" }, ...categories.map((c) => ({ value: c.slug, label: c.name }))]}
        />
        <Select
          name="wilayah"
          size="sm"
          aria-label="Kelurahan"
          defaultValue={wilayah ?? ""}
          options={[{ value: "", label: "Semua kelurahan" }, ...areas.map((a) => ({ value: String(a.id), label: a.name }))]}
        />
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

  const tabCls = (on: boolean) =>
    `flex min-h-10 flex-1 items-center justify-center rounded-xl text-sm font-medium transition-colors ${on ? "bg-white text-ink shadow-sm" : "text-ink-subtle hover:text-ink"}`;

  return (
    <main className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] gap-6 px-3 pb-10 pt-4 sm:px-4 lg:grid-cols-[minmax(0,1fr)_320px]">
      {/* ---------- Utas laporan ---------- */}
      <section aria-labelledby="feed-title" className="aui-stagger min-w-0 space-y-3">
        <h1 id="feed-title" className="sr-only">
          Laporan warga
        </h1>

        {/* Pencarian (HP) */}
        <form method="get" action="/laporan" className="lg:hidden">
          {urut && <input type="hidden" name="urut" value={urut} />}
          {status && <input type="hidden" name="status" value={status} />}
          {kategori && <input type="hidden" name="kategori" value={kategori} />}
          {wilayah && <input type="hidden" name="wilayah" value={wilayah} />}
          <label className="glass flex items-center gap-2 rounded-2xl px-3.5">
            <svg viewBox="0 0 24 24" className="size-4 shrink-0 text-ink-subtle" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            <input name="q" defaultValue={q} placeholder="Cari laporan atau LW-2026-…" aria-label="Cari laporan" className="min-h-12 w-full bg-transparent text-[15px] outline-none placeholder:text-ink-subtle" />
          </label>
        </form>

        {/* Saring kategori & kelurahan (HP); di layar lebar ada di kolom kanan */}
        <details className="glass group rounded-2xl lg:hidden" open={Boolean(kategori || wilayah) || undefined}>
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between px-4 text-sm font-medium text-ink [&::-webkit-details-marker]:hidden">
            Saring kategori dan kelurahan
            <span className="text-ink-subtle transition-transform group-open:rotate-180" aria-hidden>
              ▾
            </span>
          </summary>
          <div className="px-3 pb-3">{filterForm}</div>
        </details>

        {/* Urutan */}
        <nav aria-label="Urutkan laporan" className="glass sticky top-[72px] z-20 flex gap-1 rounded-2xl p-1">
          {tabs.map((t) => (
            <Link key={t.label} href={t.href} aria-current={t.active ? "page" : undefined} className={`${tabCls(t.active)} ${t.mobileOnly ? "lg:hidden" : ""}`}>
              {t.label}
            </Link>
          ))}
        </nav>

        {/* Saring status */}
        <div className="flex gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none]">
          {statusChips.map((s) => {
            const active = status === s.code;
            return (
              <Link
                key={s.code || "all"}
                href={hrefWith(current, { status: s.code })}
                aria-current={active ? "true" : undefined}
                className={`inline-flex min-h-9 shrink-0 items-center rounded-full px-3.5 text-sm font-medium ${active ? "bg-ink text-white" : "glass text-ink"}`}
              >
                {s.name}
              </Link>
            );
          })}
          {(activeCategory || activeArea) && (
            <Link href={hrefWith(current, { kategori: "", wilayah: "" })} className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full bg-brand-600 px-3.5 text-sm font-medium text-white">
              {[activeCategory?.name, activeArea?.name].filter(Boolean).join(", ")} <span aria-hidden>×</span>
              <span className="sr-only">hapus saringan</span>
            </Link>
          )}
        </div>

        {tampilan === "peta" ? (
          <div className="glass h-[calc(100dvh-15rem)] min-h-96 overflow-hidden rounded-3xl p-1">
            <div className="size-full overflow-hidden rounded-[20px]">
              <ReportsMap points={mapPoints} />
            </div>
          </div>
        ) : (
          <div className="glass overflow-hidden rounded-3xl">
            {canReport && (
              <div className="flex items-center gap-3 border-b border-black/[0.06] px-4 py-3">
                {viewer ? <Avatar name={viewer.name} seed={viewer.id} /> : <Avatar name="" seed={0} anonymous />}
                <Link href="/lapor" className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-ink">{viewer?.name ?? "Warga"}</span>
                  <span className="block truncate text-[15px] text-ink-subtle">Ada masalah di sekitarmu?</span>
                </Link>
                <Link href="/lapor" className="rounded-full border border-black/15 px-4 py-2 text-sm font-semibold text-ink hover:bg-black/5">
                  Lapor
                </Link>
              </div>
            )}

            {reports.length === 0 ? (
              <div className="px-6 py-16 text-center">
                <p className="text-lg font-semibold text-ink">Belum ada laporan di sini</p>
                <p className="mt-1 text-ink-muted">Coba ubah saringan atau kata kunci pencarian.</p>
                {filtered && (
                  <Link href="/laporan" className={btn({ variant: "secondary", size: "sm", className: "mt-4" })}>
                    Lihat semua laporan
                  </Link>
                )}
              </div>
            ) : (
              <ol>
                {reports.map((r) => {
                  const href = `/laporan/${r.ticketCode}`;
                  const name = reporterName(r, viewer);
                  const last = r.history[0];
                  return (
                    <li key={r.id}>
                      <ReportPost
                        href={href}
                        ticketCode={r.ticketCode}
                        title={r.title}
                        description={r.description}
                        status={r.status}
                        photos={r.photos.map((p) => p.url)}
                        place={r.area?.name.replace(/^Kelurahan /, "")}
                        createdAt={r.createdAt}
                        author={{ name, seed: r.userId, anonymous: name.startsWith("Warga (anonim)") }}
                        tag={
                          <Link href={hrefWith(current, { kategori: r.category.slug })} className="relative z-10 text-xs font-medium text-brand-700 hover:underline">
                            #{r.category.name.replace(/[^A-Za-z0-9]+/g, "")}
                          </Link>
                        }
                        reply={
                          last
                            ? { name: last.changedBy.name, roleLabel: last.changedBy.role.label, text: last.note, createdAt: last.createdAt, status: last.toStatus }
                            : null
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
                              className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-2.5 text-sm font-medium text-ink-subtle hover:bg-black/5 hover:text-ink"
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
          </div>
        )}

        {tampilan !== "peta" && pages > 1 && (
          <nav className="flex items-center justify-between gap-2" aria-label="Halaman">
            {page > 1 ? (
              <Link href={hrefWith(current, { hal: page - 1 })} className={btn({ variant: "secondary", size: "sm" })}>
                ← Lebih baru
              </Link>
            ) : (
              <span />
            )}
            <span className="font-mono text-sm text-ink-subtle">
              {page} / {pages}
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
      </section>

      {/* ---------- Kolom kanan (layar lebar) ---------- */}
      <aside className="hidden lg:block">
        <div className="aui-stagger sticky top-[84px] space-y-4" style={{ "--aui-delay": "120ms" } as CSSProperties}>
          <Card className="p-4">
            <SectionLabel className="mb-3">Cari dan saring</SectionLabel>
            {filterForm}
            <p className="mt-3 text-sm text-ink-subtle">
              {total} laporan{filtered ? " sesuai saringan" : ""}
            </p>
          </Card>

          <Card className="overflow-hidden p-1">
            <div className="flex items-center justify-between px-3 py-2">
              <SectionLabel>Peta laporan</SectionLabel>
              <span className="font-mono text-xs text-ink-subtle">{mapPoints.length} titik</span>
            </div>
            <div className="h-64 overflow-hidden rounded-xl">
              <ReportsMap points={mapPoints} />
            </div>
          </Card>

          {topics.length > 0 && (
            <Card className="py-2">
              <SectionLabel className="px-4 pb-1 pt-1">Paling banyak dilaporkan</SectionLabel>
              <ol>
                {topics.map((t, i) => (
                  <li key={t.category.slug}>
                    <Link
                      href={hrefWith(current, { kategori: t.category.slug })}
                      className={`flex items-center gap-3 px-4 py-2 hover:bg-black/5 ${kategori === t.category.slug ? "bg-brand-50" : ""}`}
                    >
                      <span className="w-4 font-mono text-sm text-ink-subtle">{i + 1}</span>
                      <span className="flex-1 font-medium text-ink">{t.category.name}</span>
                      <span className="font-mono text-xs text-ink-subtle">{t.count}</span>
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
