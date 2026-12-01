import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/dal";
import { canViewReport, reporterName } from "@/lib/reports";
import { ReportsMap } from "@/components/map";
import { Card, SectionLabel, StatusBadge, TicketStamp, btn } from "@/components/ui";
import { StaffPanel } from "@/components/staff-panel";
import type { StatusCode } from "@/lib/status";
import { CommentForm, DeleteCommentButton, RatingForm, Stars, UpvoteButton } from "@/components/engagement";

const dateTime = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" });

async function getReport(kode: string) {
  return prisma.report.findUnique({
    where: { ticketCode: kode },
    include: {
      user: { select: { name: true } },
      assignedTo: { select: { id: true, name: true } },
      category: { select: { name: true, icon: true, isSensitive: true, slaHours: true, agency: { select: { name: true } } } },
      area: { select: { name: true } },
      status: { select: { code: true, name: true } },
      photos: { orderBy: { id: "asc" }, select: { id: true, url: true, kind: true } },
      history: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          note: true,
          createdAt: true,
          toStatus: { select: { code: true, name: true } },
          changedBy: { select: { name: true, role: { select: { name: true } } } },
        },
      },
      comments: {
        orderBy: { createdAt: "asc" },
        select: { id: true, body: true, createdAt: true, userId: true, user: { select: { name: true, role: { select: { name: true, label: true } } } } },
      },
      rating: { select: { score: true, review: true, createdAt: true } },
      _count: { select: { upvotes: true, comments: true } },
    },
  });
}

export async function generateMetadata({ params }: PageProps<"/laporan/[kode]">): Promise<Metadata> {
  const { kode } = await params;
  return { title: kode };
}

export default async function ReportDetailPage({ params, searchParams }: PageProps<"/laporan/[kode]">) {
  const { kode } = await params;
  const { baru } = await searchParams;
  const [report, viewer] = await Promise.all([getReport(kode), getCurrentUser()]);

  // Laporan yang tidak boleh dilihat diperlakukan sama dengan tidak ada.
  if (!report || !canViewReport(report, viewer)) notFound();

  const isOwner = viewer?.id === report.userId;
  const isStaff = viewer?.role === "admin" || viewer?.role === "petugas";
  const officers =
    viewer?.role === "admin"
      ? await prisma.user.findMany({
          where: { isActive: true, role: { name: { in: ["petugas", "admin"] } } },
          orderBy: { name: "asc" },
          select: { id: true, name: true },
        })
      : [];
  const myUpvote = viewer
    ? await prisma.upvote.findUnique({ where: { reportId_userId: { reportId: report.id, userId: viewer.id } }, select: { userId: true } })
    : null;
  /** Nama penulis komentar yang aman ditampilkan (pelapor anonim tetap anonim di publik). */
  const commentAuthor = (c: (typeof report.comments)[number]) => {
    if (c.user.role.name !== "warga") return c.user.name;
    if (c.userId === report.userId) {
      return report.isAnonymous && !isStaff && !isOwner ? "Pelapor (anonim)" : `${c.user.name} · pelapor`;
    }
    return c.user.name;
  };
  const backHref = isStaff ? "/petugas" : isOwner ? "/laporan-saya" : "/laporan";
  const backLabel = isStaff ? "Antrian laporan" : isOwner ? "Laporan Saya" : "Semua laporan";
  const lat = report.latitude ? Number(report.latitude) : null;
  const lng = report.longitude ? Number(report.longitude) : null;
  const evidence = report.photos.filter((p) => p.kind === "LAPORAN");
  const proof = report.photos.filter((p) => p.kind === "BUKTI_SELESAI");

  const STEPS = [
    ["DITERIMA", "Diterima"],
    ["DIVERIFIKASI", "Verifikasi"],
    ["DIPROSES", "Diproses"],
    ["SELESAI", "Selesai"],
  ] as const;
  const reached = new Set(report.history.map((h) => h.toStatus.code));
  const rejected = report.status.code === "DITOLAK";
  const currentIdx = STEPS.findIndex(([c]) => c === report.status.code);

  return (
    <main className="mx-auto max-w-5xl px-4 pb-12 pt-6 sm:pt-8">
      {baru && isOwner && (
        <div role="status" className="mb-6 border-[1.5px] border-ink bg-accent-400 p-4">
          <p className="font-display text-xl font-bold uppercase tracking-[0.04em] text-ink">Laporan terkirim. Terima kasih!</p>
          <p className="mt-1 text-sm text-ink">
            Simpan nomor tiketmu: <span className="font-display text-base font-bold tracking-[0.06em]">{report.ticketCode}</span>. Petugas akan memverifikasi dalam{" "}
            {report.category.slaHours} jam.
          </p>
        </div>
      )}

      <Link href={backHref} className="font-display text-[15px] font-bold uppercase tracking-[0.08em] text-ink hover:underline">
        ← {backLabel}
      </Link>

      <header className="mt-4 border-b-2 border-ink pb-5">
        <TicketStamp code={report.ticketCode} size="lg" label="Tiket" />
        <h1 className="mt-3 font-display text-4xl font-extrabold leading-[1.02] text-ink [overflow-wrap:anywhere] sm:text-5xl">{report.title}</h1>
        <p className="mt-2 text-ink-muted">
          {report.category.name} · {report.area?.name ?? "Tanpa wilayah"} · dilaporkan {reporterName(report, viewer)}, {dateTime.format(report.createdAt)}
        </p>

        {/* Alur status: kotak tinta = sudah lewat, kuning = tahap sekarang */}
        <ol className="mt-5 grid grid-cols-4 border-[1.5px] border-ink" aria-label="Tahap penanganan">
          {STEPS.map(([code, label], i) => {
            const done = !rejected && (i < currentIdx || report.status.code === "SELESAI");
            const now = !rejected && i === currentIdx && code !== "SELESAI";
            const passed = rejected && reached.has(code);
            const dark = done || passed;
            return (
              <li
                key={code}
                aria-current={now ? "step" : undefined}
                className={`flex flex-col items-center gap-0.5 px-1 py-2 text-center ${i < 3 ? "border-r-[1.5px] border-ink" : ""} ${
                  dark ? "bg-ink" : now ? "bg-accent-400" : ""
                }`}
              >
                <span className={`font-display text-xl font-extrabold leading-none ${dark ? "text-accent-400" : "text-ink"}`}>{i + 1}</span>
                <span className={`font-display text-[13px] font-bold uppercase tracking-[0.06em] ${dark ? "text-canvas" : "text-ink"}`}>{label}</span>
              </li>
            );
          })}
        </ol>
        {rejected && (
          <p className="mt-2 border-[1.5px] border-st-ditolak px-3 py-2 font-display text-[15px] font-bold uppercase tracking-[0.06em] text-st-ditolak">
            Laporan ditolak. Alasannya ada di kronologi.
          </p>
        )}

        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
          <UpvoteButton
            reportId={report.id}
            count={report._count.upvotes}
            active={!!myUpvote}
            mode={!viewer ? "guest" : isOwner ? "owner" : "can-vote"}
          />
          <a href="#diskusi" className={btn({ variant: "secondary" })}>
            Komentar · {report.comments.length}
          </a>
        </div>
      </header>

      <div className="mt-6 grid gap-8 lg:grid-cols-[1.6fr_1fr]">
        <div className="min-w-0 space-y-8">
          {evidence.length > 0 && (
            <div className={`grid gap-2 ${evidence.length === 1 ? "grid-cols-1" : "grid-cols-2"}`}>
              {evidence.map((p, i) => (
                <a
                  key={p.id}
                  href={p.url}
                  target="_blank"
                  rel="noreferrer"
                  className={`overflow-hidden border-[1.5px] border-ink bg-neutral-200 ${evidence.length === 3 && i === 0 ? "col-span-2" : ""}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.url} alt={`Foto laporan ${i + 1}`} className="aspect-video size-full object-cover" />
                </a>
              ))}
            </div>
          )}

          <section>
            <SectionLabel>Cerita warga</SectionLabel>
            <p className="mt-2 whitespace-pre-line text-[17px] leading-relaxed text-ink [overflow-wrap:anywhere]">{report.description}</p>
          </section>

          {proof.length > 0 && (
            <section>
              <SectionLabel>Foto bukti penyelesaian</SectionLabel>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {proof.map((p) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={p.id} src={p.url} alt="Bukti penyelesaian" className="aspect-video w-full border-[1.5px] border-ink object-cover" />
                ))}
              </div>
            </section>
          )}

          <section>
            <SectionLabel className="border-b-2 border-ink pb-2">Kronologi</SectionLabel>
            <ol>
              {report.history.map((h) => (
                <li key={h.id} className="grid grid-cols-[104px_minmax(0,1fr)] gap-3 border-b border-ink py-3 sm:grid-cols-[136px_minmax(0,1fr)]">
                  <time className="font-display text-[15px] font-semibold uppercase leading-snug tracking-[0.04em] text-ink-muted">{dateTime.format(h.createdAt)}</time>
                  <div className="min-w-0">
                    <StatusBadge code={h.toStatus.code} name={h.toStatus.name} />
                    {h.note && <p className="mt-1 text-[15px] text-ink [overflow-wrap:anywhere]">{h.note}</p>}
                    <p className="mt-0.5 text-sm text-ink-subtle">
                      oleh {h.changedBy.role.name === "warga" ? "pelapor" : `${h.changedBy.name} (${h.changedBy.role.name})`}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          {report.status.code === "SELESAI" && (report.rating || isOwner) && (
            <section>
              <SectionLabel>Penilaian pelapor</SectionLabel>
              {report.rating ? (
                <div className="mt-2">
                  <div className="flex items-center gap-2">
                    <Stars score={report.rating.score} />
                    <span className="font-display text-lg font-bold text-ink">{report.rating.score}/5</span>
                  </div>
                  {report.rating.review && <p className="mt-2 text-ink">&ldquo;{report.rating.review}&rdquo;</p>}
                </div>
              ) : (
                <div className="mt-2">
                  <p className="mb-3 text-sm text-ink-muted">Laporanmu sudah selesai. Seberapa puas kamu dengan penanganannya?</p>
                  <RatingForm reportId={report.id} />
                </div>
              )}
            </section>
          )}

          <section>
            <SectionLabel id="diskusi" className="scroll-mt-24 border-b-2 border-ink pb-2">
              Diskusi · {report.comments.length}
            </SectionLabel>
            <ul>
              {report.comments.map((c) => {
                const staffComment = c.user.role.name !== "warga";
                return (
                  <li key={c.id} className="flex gap-3 border-b border-line-soft py-3">
                    <span
                      className={`grid size-9 shrink-0 place-items-center border-[1.5px] border-ink font-display text-base font-bold ${staffComment ? "bg-ink text-accent-400" : "bg-surface text-ink"}`}
                      aria-hidden
                    >
                      {commentAuthor(c).charAt(0).toUpperCase()}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="text-sm font-semibold text-ink">{commentAuthor(c)}</span>
                        {staffComment && (
                          <span className="bg-ink px-1.5 font-display text-xs font-bold uppercase tracking-[0.06em] text-accent-400">{c.user.role.label}</span>
                        )}
                        <time className="text-xs text-ink-subtle">{dateTime.format(c.createdAt)}</time>
                        {viewer && (viewer.id === c.userId || viewer.role === "admin") && (
                          <span className="ml-auto">
                            <DeleteCommentButton commentId={c.id} />
                          </span>
                        )}
                      </div>
                      <p className="mt-1 whitespace-pre-line break-words text-[15px] text-ink">{c.body}</p>
                    </div>
                  </li>
                );
              })}
              {report.comments.length === 0 && <li className="py-3 text-sm text-ink-subtle">Belum ada komentar.</li>}
            </ul>
            <div className="mt-4">
              {viewer ? (
                <CommentForm reportId={report.id} />
              ) : (
                <p className="text-sm text-ink-muted">
                  <Link href="/masuk" className="font-semibold text-brand-700 underline">
                    Masuk
                  </Link>{" "}
                  untuk ikut berdiskusi.
                </p>
              )}
            </div>
          </section>
        </div>

        <aside className="space-y-6">
          {isStaff && viewer && (
            <StaffPanel
              reportId={report.id}
              statusCode={report.status.code as StatusCode}
              assignee={report.assignedTo}
              isPublic={report.isPublic}
              viewer={{ id: viewer.id, role: viewer.role }}
              officers={officers}
            />
          )}
          {lat !== null && lng !== null && (
            <Card className="overflow-hidden">
              <div className="h-56">
                <ReportsMap
                  zoom={17}
                  points={[{ ticketCode: report.ticketCode, title: report.title, lat, lng, statusCode: report.status.code, statusName: report.status.name, categoryName: report.category.name }]}
                />
              </div>
              <a
                href={`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=18/${lat}/${lng}`}
                target="_blank"
                rel="noreferrer"
                className="block border-t-[1.5px] border-ink px-4 py-2.5 font-display text-[15px] font-bold uppercase tracking-[0.06em] text-ink hover:bg-ink/5"
              >
                Buka di peta besar ↗
              </a>
            </Card>
          )}

          <Card>
            <SectionLabel className="border-b-[1.5px] border-ink px-4 py-2.5">Data laporan</SectionLabel>
            <dl className="text-sm">
              {[
                ["Kategori", report.category.name],
                ["Ditangani oleh", report.category.agency?.name ?? "-"],
                ["Wilayah", report.area?.name ?? "-"],
                ["Alamat / patokan", report.address ?? "-"],
                ["Pelapor", reporterName(report, viewer)],
                ...(isStaff ? [["Petugas", report.assignedTo?.name ?? "Belum ditugaskan"], ["Tampil di publik", report.isPublic ? "Ya" : "Tidak"]] : []),
                ["Target respons", `${report.category.slaHours} jam`],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 border-b border-line-soft px-4 py-2.5 last:border-b-0">
                  <dt className="text-ink-muted">{k}</dt>
                  <dd className="text-right font-semibold text-ink">{v}</dd>
                </div>
              ))}
            </dl>
          </Card>
        </aside>
      </div>
    </main>
  );
}
