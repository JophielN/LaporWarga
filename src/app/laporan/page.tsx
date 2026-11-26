import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { PUBLIC_REPORT_WHERE, reporterName } from "@/lib/reports";
import { getCurrentUser, type CurrentUser } from "@/lib/dal";
import type { Prisma } from "@/generated/prisma/client";
import type { MapPoint } from "@/lib/geo";
import { ReportsMap } from "@/components/map";
import { FeedUpvote, ShareButton } from "@/components/engagement";
import { Avatar, Card, StatusBadge, btn, field, timeAgo, formatDate } from "@/components/ui";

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
        <input name="q" defaultValue={q} placeholder="Cari judul atau nomor tiket" aria-label="Cari laporan" className={field({ size: "sm", className: "min-h-11 rounded-full pl-10" })} />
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
        <button className={btn({ variant: "dark", size: "sm", className: "flex-1" })}>Terapkan</button>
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
    <main className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] justify-center gap-8 px-0 sm:px-4 lg:grid-cols-[minmax(0,620px)_320px]">
      {/* ---------- Feed ---------- */}
      <section aria-labelledby="feed-title" className="min-w-0 border-line-soft bg-surface sm:border-x">
        <div className="sticky top-16 z-20 border-b border-line-soft bg-surface/90 backdrop-blur">
          <div className="flex items-center justify-between px-4 pt-3">
            <h1 id="feed-title" className="text-lg font-bold tracking-tight text-ink">Laporan warga</h1>
            <span className="text-sm text-ink-subtle">{total} laporan{filtered ? " sesuai filter" : ""}</span>
          </div>
          <nav aria-label="Urutkan laporan" className="mt-1 flex">
            {tabs.map((t) => (
              <Link
                key={t.label}
                href={t.href}
                aria-current={t.active ? "page" : undefined}
                className={`relative flex min-h-12 flex-1 items-center justify-center text-sm font-semibold transition-colors hover:bg-canvas ${
                  t.active ? "text-ink" : "text-ink-subtle"
                } ${t.mobileOnly ? "lg:hidden" : ""}`}
              >
                {t.label}
                {t.active && <span className="absolute bottom-0 h-1 w-12 rounded-full bg-brand-600" aria-hidden />}
              </Link>
            ))}
          </nav>
        </div>

        {/* Pencarian & filter di HP; di layar lebar pindah ke kolom kanan */}
        <details className="group border-b border-line-soft lg:hidden" open={filtered || undefined}>
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-4 text-sm font-semibold text-ink-muted [&::-webkit-details-marker]:hidden">
            <span className="inline-flex items-center gap-2">
              <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                <path d="M4 6h16M7 12h10M10 18h4" />
              </svg>
              Cari & filter
              {(activeCategory || activeArea || q) && (
                <span className="rounded-full bg-brand-100 px-2 py-0.5 text-xs text-brand-800">
                  {[q && `"${q}"`, activeCategory?.name, activeArea?.name].filter(Boolean).join(" · ")}
                </span>
              )}
            </span>
            <svg viewBox="0 0 24 24" className="size-4 transition-transform group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <path d="m6 9 6 6 6-6" />
            </svg>
          </summary>
          <div className="px-4 pb-4">{filterForm}</div>
        </details>

        {/* Chip status */}
        <div className="flex gap-2 overflow-x-auto border-b border-line-soft px-4 py-3 [scrollbar-width:none]">
          {statusChips.map((s) => {
            const active = status === s.code;
            return (
              <Link
                key={s.code || "all"}
                href={hrefWith(current, { status: s.code })}
                aria-current={active ? "true" : undefined}
                className={`inline-flex min-h-9 shrink-0 items-center rounded-full px-3.5 text-sm font-semibold transition-colors ${
                  active ? "bg-ink text-white" : "border border-line text-ink-muted hover:bg-canvas"
                }`}
              >
                {s.name}
              </Link>
            );
          })}
        </div>

        {tampilan === "peta" ? (
          <div className="h-[calc(100dvh-16rem)] min-h-96">
            <ReportsMap points={mapPoints} />
          </div>
        ) : (
          <>
            {canReport && <Composer viewer={viewer} />}

            {reports.length === 0 ? (
              <div className="px-6 py-16 text-center">
                <p className="text-lg font-bold text-ink">Belum ada laporan di sini</p>
                <p className="mt-1 text-ink-muted">Coba ubah filter atau kata kunci pencarian.</p>
                {filtered && (
                  <Link href="/laporan" className={btn({ variant: "secondary", size: "sm", className: "mt-4" })}>
                    Lihat semua laporan
                  </Link>
                )}
              </div>
            ) : (
              <ol>
                {reports.map((r) => (
                  <li key={r.id}>
                    <Post report={r} viewer={viewer} upvoted={myUpvotes.has(r.id)} topicHref={hrefWith(current, { kategori: r.category.slug })} />
                  </li>
                ))}
              </ol>
            )}

            {pages > 1 && (
              <nav className="flex items-center justify-between gap-2 px-4 py-4 text-sm" aria-label="Halaman">
                {page > 1 ? (
                  <Link href={hrefWith(current, { hal: page - 1 })} className={btn({ variant: "ghost", size: "sm" })}>← Lebih baru</Link>
                ) : (
                  <span />
                )}
                <span className="text-ink-subtle">Halaman {page} dari {pages}</span>
                {page < pages ? (
                  <Link href={hrefWith(current, { hal: page + 1 })} className={btn({ variant: "ghost", size: "sm" })}>Lebih lama →</Link>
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
        <div className="sticky top-20 space-y-4 py-4">
          <Card className="p-4">{filterForm}</Card>

          <Card className="overflow-hidden">
            <div className="flex items-center justify-between px-4 pt-3 pb-2">
              <h2 className="font-bold text-ink">Peta laporan</h2>
              <span className="text-xs text-ink-subtle">{mapPoints.length} titik</span>
            </div>
            <div className="h-64">
              <ReportsMap points={mapPoints} />
            </div>
          </Card>

          {topics.length > 0 && (
            <Card className="py-2">
              <h2 className="px-4 pt-1 pb-2 font-bold text-ink">Paling banyak dilaporkan</h2>
              <ul>
                {topics.map((t) => (
                  <li key={t.category.slug}>
                    <Link
                      href={hrefWith(current, { kategori: t.category.slug })}
                      className={`block px-4 py-2.5 transition-colors hover:bg-canvas ${kategori === t.category.slug ? "bg-brand-50" : ""}`}
                    >
                      <span className="block text-xs text-ink-subtle">Kategori</span>
                      <span className="block font-semibold text-ink">{t.category.name}</span>
                      <span className="block text-xs text-ink-subtle">{t.count} laporan</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </aside>
    </main>
  );
}

function Composer({ viewer }: { viewer: CurrentUser | null }) {
  return (
    <div className="flex items-center gap-3 border-b border-line-soft px-4 py-3">
      {viewer ? <Avatar name={viewer.name} seed={viewer.id} /> : <Avatar name="" seed={0} anonymous />}
      <Link href="/lapor" className="flex min-h-11 flex-1 items-center rounded-full text-[15px] text-ink-subtle hover:text-ink-muted">
        Ada masalah di sekitarmu?
      </Link>
      <Link href="/lapor" className={btn({ size: "sm", className: "rounded-full px-5" })}>
        Lapor
      </Link>
    </div>
  );
}

type FeedReport = {
  id: number;
  ticketCode: string;
  title: string;
  description: string;
  createdAt: Date;
  isAnonymous: boolean;
  userId: number;
  user: { name: string };
  category: { name: string; slug: string };
  area: { name: string } | null;
  status: { code: string; name: string };
  photos: { url: string }[];
  _count: { upvotes: number; comments: number };
};

function Post({ report: r, viewer, upvoted, topicHref }: { report: FeedReport; viewer: CurrentUser | null; upvoted: boolean; topicHref: string }) {
  const name = reporterName(r, viewer);
  const showsIdentity = !name.startsWith("Warga (anonim)");
  const href = `/laporan/${r.ticketCode}`;
  const mode = !viewer ? "guest" : viewer.id === r.userId ? "owner" : "can-vote";

  return (
    <article className="relative flex gap-3 border-b border-line-soft px-4 py-4 transition-colors hover:bg-canvas/60">
      <Avatar name={r.user.name} seed={r.userId} anonymous={!showsIdentity} />

      <div className="min-w-0 flex-1">
        <header className="flex items-start justify-between gap-2">
          <p className="min-w-0 truncate text-[15px] leading-5">
            <span className="font-bold text-ink">{name}</span>
            <span className="text-ink-subtle">
              {r.area ? ` · ${r.area.name}` : ""} ·{" "}
              <time dateTime={r.createdAt.toISOString()} title={formatDate(r.createdAt)}>{timeAgo(r.createdAt)}</time>
            </span>
          </p>
          <StatusBadge code={r.status.code} name={r.status.name} />
        </header>

        <Link href={topicHref} className="relative z-10 mt-0.5 inline-block text-sm font-medium text-brand-700 hover:underline">
          #{r.category.name.replace(/\s+/g, "")}
        </Link>

        <h2 className="mt-1 font-semibold leading-snug text-ink [overflow-wrap:anywhere]">
          {/* Tautan "melar" menutupi seluruh post; tombol aksi ada di atasnya (z-10). */}
          <Link href={href} className="after:absolute after:inset-0 after:content-['']">
            {r.title}
          </Link>
        </h2>
        <p className="mt-1 line-clamp-3 text-[15px] leading-relaxed text-ink-muted [overflow-wrap:anywhere]">{r.description}</p>

        {r.photos.length > 0 && <PhotoGrid photos={r.photos} />}

        <footer className="-ml-2.5 mt-2 flex items-center justify-between">
          <div className="flex items-center gap-1">
            <FeedUpvote reportId={r.id} count={r._count.upvotes} active={upvoted} mode={mode} />
            <Link
              href={`${href}#diskusi`}
              aria-label={`${r._count.comments} komentar`}
              className="relative z-10 inline-flex min-h-10 items-center gap-1.5 rounded-full px-2.5 text-sm font-medium text-ink-subtle transition-colors hover:bg-sky-50 hover:text-sky-700"
            >
              <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden>
                <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" />
              </svg>
              <span className="tabular-nums">{r._count.comments}</span>
            </Link>
            <ShareButton path={href} title={r.title} />
          </div>
          <span className="font-mono text-xs text-ink-subtle">{r.ticketCode}</span>
        </footer>
      </div>
    </article>
  );
}

function PhotoGrid({ photos }: { photos: { url: string }[] }) {
  /* eslint-disable @next/next/no-img-element */
  if (photos.length === 1) {
    return (
      <div className="mt-3 overflow-hidden rounded-2xl border border-line-soft bg-canvas">
        <img src={photos[0].url} alt="" loading="lazy" className="max-h-[420px] w-full object-cover" />
      </div>
    );
  }
  return (
    <div className={`mt-3 grid aspect-[16/10] grid-cols-2 gap-0.5 overflow-hidden rounded-2xl border border-line-soft bg-canvas ${photos.length > 2 ? "grid-rows-2" : ""}`}>
      {photos.map((p, i) => (
        <img
          key={p.url}
          src={p.url}
          alt=""
          loading="lazy"
          className={`size-full object-cover ${photos.length === 3 && i === 0 ? "row-span-2" : ""}`}
        />
      ))}
    </div>
  );
  /* eslint-enable @next/next/no-img-element */
}
