import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/dal";
import { homeForRole } from "@/lib/session";
import { PUBLIC_REPORT_WHERE, reporterName } from "@/lib/reports";
import { CategoryIcon } from "@/components/category-icon";
import { ReportPost } from "@/components/report-post";
import { Card, SectionLabel, btn } from "@/components/ui";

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
        description: true,
        createdAt: true,
        isAnonymous: true,
        userId: true,
        user: { select: { name: true } },
        category: { select: { name: true, slug: true } },
        area: { select: { name: true } },
        status: { select: { code: true, name: true } },
        photos: { where: { kind: "LAPORAN" }, take: 1, orderBy: { id: "asc" }, select: { url: true } },
        history: {
          where: { changedBy: { role: { name: { in: ["petugas", "admin"] } } } },
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { note: true, createdAt: true, toStatus: { select: { code: true, name: true } }, changedBy: { select: { name: true, role: { select: { label: true } } } } },
        },
      },
    }),
  ]);

  const isStaff = user && user.role !== "warga";
  const cta = isStaff ? homeForRole(user.role) : "/lapor";

  return (
    <main className="mx-auto max-w-6xl space-y-5 px-3 pb-10 pt-4 sm:px-4 md:pt-8">
      <section className="grid gap-5 md:grid-cols-[1.2fr_1fr]">
        <div className="glass-strong rounded-3xl p-5 sm:p-7">
          <p className="font-mono text-xs text-ink-subtle">
            {district?.name ?? "Lingkunganmu"} · {active} aktif · {done} selesai
          </p>
          <h1 className="mt-3 text-[34px] font-semibold leading-[1.1] tracking-tight text-ink sm:text-5xl">Ada masalah di sekitarmu?</h1>
          <p className="mt-3 max-w-lg text-[17px] leading-relaxed text-ink-muted">
            Foto, tandai di peta, kirim. Kamu dapat nomor tiket, dan setiap kabar dari petugas muncul sebagai balasan di laporanmu.
          </p>
          <div className="mt-6 flex flex-col gap-2 sm:flex-row">
            <Link href={cta} className={btn({ size: "lg" })}>
              {isStaff ? "Buka dashboard" : "+ Buat laporan"}
            </Link>
            <Link href="/laporan?tampilan=peta" className={btn({ variant: "secondary", size: "lg" })}>
              Lihat di peta
            </Link>
          </div>
        </div>

        <Card className="self-end p-5">
          <SectionLabel>Alur laporan</SectionLabel>
          <ol className="mt-3 space-y-3">
            {[
              ["Diterima", "Masuk sistem, kamu dapat nomor tiket"],
              ["Diverifikasi", "Petugas mengecek lokasi"],
              ["Diproses", "Ditangani dinas terkait"],
              ["Selesai", "Ada foto bukti dan catatan petugas"],
            ].map(([t, d], i) => (
              <li key={t} className="flex items-start gap-3">
                <span className={`grid size-6 shrink-0 place-items-center rounded-full font-mono text-xs font-semibold ${i === 3 ? "bg-brand-600 text-white" : "bg-white text-ink"}`}>{i + 1}</span>
                <span>
                  <span className="block text-[15px] font-medium text-ink">{t}</span>
                  <span className="block text-sm text-ink-subtle">{d}</span>
                </span>
              </li>
            ))}
          </ol>
        </Card>
      </section>

      <section className="glass overflow-hidden rounded-3xl">
        <div className="flex items-center justify-between border-b border-black/[0.06] px-4 py-3">
          <SectionLabel className="text-lg">Kabar terbaru</SectionLabel>
          <Link href="/laporan" className="text-sm font-semibold text-brand-700 hover:underline">
            Lihat semua
          </Link>
        </div>
        {latest.length === 0 ? (
          <p className="px-4 py-10 text-ink-muted">Belum ada laporan publik. Jadilah yang pertama melapor.</p>
        ) : (
          <div className="grid grid-cols-[minmax(0,1fr)] md:grid-cols-2">
            {latest.map((r) => {
              const name = reporterName(r, user);
              const last = r.history[0];
              return (
                <ReportPost
                  key={r.id}
                  href={`/laporan/${r.ticketCode}`}
                  ticketCode={r.ticketCode}
                  title={r.title}
                  description={r.description}
                  status={r.status}
                  photos={r.photos.map((p) => p.url)}
                  place={r.area?.name.replace(/^Kelurahan /, "")}
                  createdAt={r.createdAt}
                  author={{ name, seed: r.userId, anonymous: name.startsWith("Warga (anonim)") }}
                  reply={last ? { name: last.changedBy.name, roleLabel: last.changedBy.role.label, text: last.note, createdAt: last.createdAt, status: last.toStatus } : null}
                />
              );
            })}
          </div>
        )}
      </section>

      <section>
        <SectionLabel className="px-1 pb-2 text-lg">Apa yang bisa dilaporkan</SectionLabel>
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((c) => (
            <li key={c.id} className="glass flex gap-3 rounded-2xl p-4">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700">
                <CategoryIcon slug={c.slug} />
              </span>
              <div className="min-w-0">
                <h3 className="font-semibold text-ink">{c.name}</h3>
                {c.description && <p className="text-sm text-ink-muted">{c.description}</p>}
                <p className="mt-1 font-mono text-xs text-brand-700">target respons {c.slaHours} jam</p>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
