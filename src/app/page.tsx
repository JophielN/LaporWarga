import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/dal";
import { homeForRole } from "@/lib/session";
import { PUBLIC_REPORT_WHERE, reporterName } from "@/lib/reports";
import { CategoryIcon } from "@/components/category-icon";
import { ReportRow } from "@/components/report-row";
import { SectionLabel, btn, timeAgo } from "@/components/ui";

const ACTIVE = ["DITERIMA", "DIVERIFIKASI", "DIPROSES"];

export default async function Home() {
  const [user, district, categories, active, done, latest] = await Promise.all([
    getCurrentUser(),
    prisma.area.findFirst({ where: { type: "KECAMATAN" }, orderBy: { id: "asc" }, select: { name: true } }),
    prisma.category.findMany({ where: { isActive: true }, orderBy: { id: "asc" } }),
    prisma.report.count({ where: { AND: [PUBLIC_REPORT_WHERE, { status: { code: { in: ACTIVE } } }] } }),
    prisma.report.count({ where: { AND: [PUBLIC_REPORT_WHERE, { status: { code: "SELESAI" } }] } }),
    prisma.report.findMany({
      where: PUBLIC_REPORT_WHERE,
      orderBy: { createdAt: "desc" },
      take: 4,
      select: {
        id: true,
        ticketCode: true,
        title: true,
        createdAt: true,
        isAnonymous: true,
        userId: true,
        user: { select: { name: true } },
        category: { select: { name: true, slug: true } },
        area: { select: { name: true } },
        status: { select: { code: true, name: true } },
        photos: { where: { kind: "LAPORAN" }, take: 1, orderBy: { id: "asc" }, select: { url: true } },
      },
    }),
  ]);

  const isStaff = user && user.role !== "warga";
  const cta = isStaff ? homeForRole(user.role) : "/lapor";

  return (
    <main>
      {/* Pita kuning: wilayah dan jumlah laporan aktif */}
      <div className="border-b-2 border-ink bg-accent-400">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-2 font-display text-[15px] font-bold uppercase tracking-[0.12em] text-ink">
          <span className="truncate">{district?.name.replace(/^Kecamatan /, "Kec. ") ?? "Lingkunganmu"}</span>
          <span className="shrink-0">
            {active} aktif<span className="hidden sm:inline"> · {done} selesai</span>
          </span>
        </div>
      </div>

      <section className="mx-auto grid max-w-6xl gap-10 px-4 py-10 md:grid-cols-[1.25fr_1fr] md:py-14">
        <div>
          <h1 className="font-display text-[52px] font-extrabold uppercase leading-[0.95] tracking-[0.005em] text-ink sm:text-7xl">
            Ada yang rusak di jalanmu?
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink-muted">
            Foto, tandai di peta, kirim. Kamu dapat nomor tiket, dan petugas kelurahan mengabari setiap kali laporanmu bergerak.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link href={cta} className={btn({ size: "lg", className: "justify-between gap-8 sm:justify-center" })}>
              {isStaff ? "Buka dashboard" : "Buat laporan"} <span aria-hidden>→</span>
            </Link>
            <Link href="/laporan" className={btn({ variant: "secondary", size: "lg" })}>
              Lihat laporan warga
            </Link>
          </div>
        </div>

        {/* Alur status sebagai empat kotak, sama dengan yang dilihat di detail laporan */}
        <div className="self-end">
          <SectionLabel className="mb-3">Alur laporan</SectionLabel>
          <ol className="grid grid-cols-4 border-[1.5px] border-ink">
            {[
              ["Diterima", "Masuk sistem, dapat nomor tiket"],
              ["Verifikasi", "Petugas mengecek lokasi"],
              ["Diproses", "Ditangani dinas terkait"],
              ["Selesai", "Ada foto bukti dan catatan"],
            ].map(([t, d], i) => (
              <li key={t} className={`flex flex-col gap-1 p-3 ${i < 3 ? "border-r-[1.5px] border-ink" : ""} ${i === 3 ? "bg-ink text-canvas" : ""}`}>
                <span className={`font-display text-3xl font-extrabold leading-none ${i === 3 ? "text-accent-400" : "text-ink"}`}>{i + 1}</span>
                <span className="font-display text-[15px] font-bold uppercase tracking-[0.06em]">{t}</span>
                <span className={`hidden text-xs leading-snug sm:block ${i === 3 ? "text-canvas/80" : "text-ink-subtle"}`}>{d}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="border-t-2 border-ink">
        <div className="mx-auto max-w-6xl px-4 py-10">
          <div className="flex items-end justify-between gap-4 border-b-2 border-ink pb-3">
            <SectionLabel className="text-2xl">Laporan terbaru</SectionLabel>
            <Link href="/laporan" className="font-display text-[15px] font-bold uppercase tracking-[0.08em] text-brand-700 hover:underline">
              Semua laporan →
            </Link>
          </div>
          {latest.length === 0 ? (
            <p className="py-10 text-ink-muted">Belum ada laporan publik. Jadilah yang pertama melapor.</p>
          ) : (
            <div className="grid grid-cols-[minmax(0,1fr)] md:grid-cols-2 md:gap-x-8">
              {latest.map((r) => (
                <ReportRow
                  key={r.id}
                  href={`/laporan/${r.ticketCode}`}
                  ticketCode={r.ticketCode}
                  title={r.title}
                  status={r.status}
                  photoUrl={r.photos[0]?.url}
                  categorySlug={r.category.slug}
                  meta={`${r.category.name} · ${r.area?.name.replace(/^Kelurahan /, "") ?? "-"} · ${timeAgo(r.createdAt)} · ${reporterName(r, user)}`}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="border-t-2 border-ink">
        <div className="mx-auto max-w-6xl px-4 py-10">
          <SectionLabel className="border-b-2 border-ink pb-3 text-2xl">Apa yang bisa dilaporkan</SectionLabel>
          <ul className="grid grid-cols-[minmax(0,1fr)] sm:grid-cols-2 sm:gap-x-8 lg:grid-cols-3">
            {categories.map((c) => (
              <li key={c.id} className="flex gap-4 border-b border-ink py-4">
                <span className="grid size-12 shrink-0 place-items-center border-[1.5px] border-ink bg-surface text-ink">
                  <CategoryIcon slug={c.slug} />
                </span>
                <div className="min-w-0">
                  <h3 className="font-display text-xl font-bold uppercase tracking-[0.04em] text-ink">{c.name}</h3>
                  {c.description && <p className="text-sm text-ink-muted">{c.description}</p>}
                  <p className="mt-1 font-display text-sm font-semibold uppercase tracking-[0.08em] text-brand-700">
                    Target respons {c.slaHours} jam
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </main>
  );
}
