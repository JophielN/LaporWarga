import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/dal";
import { canViewReport, reporterName } from "@/lib/reports";
import { ReportsMap } from "@/components/map";
import { Avatar, Card, SectionLabel, StatusBadge, btn, daysSince } from "@/components/ui";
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
  const reporter = reporterName(report, viewer);
  const ageDays = daysSince(report.createdAt);

  // Utas: kabar status dari petugas (selain catatan pertama oleh pelapor) dan komentar, urut waktu.
  type Entry =
    | { kind: "status"; id: string; at: Date; h: (typeof report.history)[number] }
    | { kind: "comment"; id: string; at: Date; c: (typeof report.comments)[number] };
  const entries: Entry[] = [
    ...report.history.slice(1).map((h) => ({ kind: "status" as const, id: `h${h.id}`, at: h.createdAt, h })),
    ...report.comments.map((c) => ({ kind: "comment" as const, id: `c${c.id}`, at: c.createdAt, c })),
  ].sort((a, b) => a.at.getTime() - b.at.getTime());

  const rail = (show: boolean) => (show ? <span className="mt-1.5 min-h-4 w-0.5 flex-1 rounded-full bg-ink/20" aria-hidden /> : null);

  return (
    <main className="mx-auto max-w-5xl px-3 pb-10 pt-4 sm:px-4 sm:pt-6">
      <div className="mb-3 flex items-center justify-between gap-3">
        <Link href={backHref} className="glass inline-flex min-h-10 items-center rounded-full px-4 text-sm font-semibold text-brand-700">
          ‹ {backLabel}
        </Link>
        <span className="glass inline-flex min-h-10 items-center rounded-full px-4 font-mono text-sm text-ink">{report.ticketCode}</span>
      </div>

      {baru && isOwner && (
        <div role="status" className="glass-strong mb-4 rounded-2xl border-l-4 !border-l-brand-600 p-4">
          <p className="font-semibold text-ink">Laporan terkirim. Terima kasih!</p>
          <p className="mt-1 text-sm text-ink-muted">
            Simpan nomor tiketmu: <span className="font-mono font-semibold text-ink">{report.ticketCode}</span>. Petugas akan memverifikasi dalam {report.category.slaHours} jam, dan
            kabarnya muncul sebagai balasan di bawah.
          </p>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        {/* ---------- Utas ---------- */}
        <section className="glass-strong min-w-0 overflow-hidden rounded-3xl" aria-label="Utas laporan">
          {/* Laporan asli */}
          <div className="grid grid-cols-[40px_minmax(0,1fr)] gap-x-3 px-4 pt-4">
            <div className="flex flex-col items-center">
              <Avatar name={reporter} seed={report.userId} anonymous={reporter.startsWith("Warga (anonim)")} />
              {rail(entries.length > 0)}
            </div>
            <div className="min-w-0 pb-4">
              <div className="flex items-baseline gap-2">
                <span className="truncate font-semibold text-ink">{reporter}</span>
                <time className="shrink-0 text-sm text-ink-subtle" dateTime={report.createdAt.toISOString()}>
                  {dateTime.format(report.createdAt)}
                </time>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <StatusBadge code={report.status.code} name={report.status.name} />
                {!rejected && report.status.code !== "SELESAI" && (
                  <span className="font-mono text-xs text-ink-subtle">
                    hari ke-{ageDays + 1} · target {report.category.slaHours} jam
                  </span>
                )}
                <span className="text-xs font-medium text-brand-700">#{report.category.name.replace(/[^A-Za-z0-9]+/g, "")}</span>
              </div>
              <h1 className="mt-2 text-xl font-semibold leading-snug text-ink [overflow-wrap:anywhere] sm:text-2xl">{report.title}</h1>
              <p className="mt-1 whitespace-pre-line text-[15px] leading-relaxed text-ink [overflow-wrap:anywhere]">{report.description}</p>
              {report.address && <p className="mt-1 text-sm text-ink-subtle">Lokasi: {report.address}{report.area ? `, ${report.area.name}` : ""}</p>}

              {evidence.length > 0 && (
                <div className={`mt-3 grid gap-1 overflow-hidden rounded-xl ${evidence.length === 1 ? "grid-cols-1" : "grid-cols-2"}`}>
                  {evidence.map((p, i) => (
                    <a key={p.id} href={p.url} target="_blank" rel="noreferrer" className={`overflow-hidden bg-neutral-100 ${evidence.length === 3 && i === 0 ? "col-span-2" : ""}`}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={p.url} alt={`Foto laporan ${i + 1}`} className="aspect-video size-full object-cover" />
                    </a>
                  ))}
                </div>
              )}

              {/* Tahap penanganan */}
              <ol className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5" aria-label="Tahap penanganan">
                {STEPS.map(([code, label], i) => {
                  const done = !rejected ? i < currentIdx || report.status.code === "SELESAI" : reached.has(code);
                  const now = !rejected && i === currentIdx && code !== "SELESAI";
                  return (
                    <li key={code} aria-current={now ? "step" : undefined} className="flex items-center gap-1.5">
                      <span
                        className={`grid size-5 place-items-center rounded-full font-mono text-[11px] font-semibold ${
                          done ? "bg-brand-600 text-white" : now ? "bg-st-diproses text-white" : "bg-white text-ink-subtle ring-1 ring-black/10"
                        }`}
                      >
                        {i + 1}
                      </span>
                      <span className={`text-xs ${done || now ? "font-medium text-ink" : "text-ink-subtle"}`}>{label}</span>
                    </li>
                  );
                })}
                {rejected && <li className="text-xs font-semibold text-st-ditolak">Ditolak</li>}
              </ol>

              <div className="relative mt-2 -ml-2 flex flex-wrap items-center gap-1">
                <UpvoteButton reportId={report.id} count={report._count.upvotes} active={!!myUpvote} mode={!viewer ? "guest" : isOwner ? "owner" : "can-vote"} />
                <a href="#balas" className={btn({ variant: "ghost", size: "sm" })}>
                  {report.comments.length} komentar
                </a>
              </div>
            </div>
          </div>

          {/* Balasan: kabar status dan komentar */}
          {entries.map((e, idx) => {
            const last = idx === entries.length - 1;
            if (e.kind === "status") {
              const h = e.h;
              const staff = h.changedBy.role.name !== "warga";
              const showProof = h.toStatus.code === "SELESAI" && proof.length > 0;
              return (
                <div key={e.id} className="grid grid-cols-[40px_minmax(0,1fr)] gap-x-3 px-4">
                  <div className="flex flex-col items-center">
                    <span className="grid size-9 place-items-center rounded-full bg-brand-600 text-sm font-semibold text-white" aria-hidden>
                      {h.changedBy.name.charAt(0).toUpperCase()}
                    </span>
                    {rail(!last)}
                  </div>
                  <div className="min-w-0 pb-4">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <span className="font-semibold text-ink">{staff ? h.changedBy.name : "Pelapor"}</span>
                      {staff && <span className="rounded bg-brand-600 px-1.5 text-[11px] font-semibold capitalize leading-[18px] text-white">{h.changedBy.role.name}</span>}
                      <time className="text-sm text-ink-subtle">{dateTime.format(h.createdAt)}</time>
                    </div>
                    <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-sm text-ink-subtle">
                      mengubah status jadi <StatusBadge code={h.toStatus.code} name={h.toStatus.name} />
                    </p>
                    {h.note && <p className="mt-1 text-[15px] text-ink [overflow-wrap:anywhere]">{h.note}</p>}
                    {showProof && (
                      <div className="mt-2 grid grid-cols-2 gap-1 overflow-hidden rounded-xl">
                        {proof.map((p) => (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img key={p.id} src={p.url} alt="Bukti penyelesaian" className="aspect-video w-full object-cover" />
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            }
            const c = e.c;
            const staffComment = c.user.role.name !== "warga";
            const author = commentAuthor(c);
            return (
              <div key={e.id} className="grid grid-cols-[40px_minmax(0,1fr)] gap-x-3 px-4">
                <div className="flex flex-col items-center">
                  {staffComment ? (
                    <span className="grid size-9 place-items-center rounded-full bg-brand-600 text-sm font-semibold text-white" aria-hidden>
                      {author.charAt(0).toUpperCase()}
                    </span>
                  ) : (
                    <Avatar name={author} seed={c.userId} anonymous={author.startsWith("Pelapor (anonim)")} className="size-9" />
                  )}
                  {rail(!last)}
                </div>
                <div className="min-w-0 pb-4">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <span className="font-semibold text-ink">{author}</span>
                    {staffComment && <span className="rounded bg-brand-600 px-1.5 text-[11px] font-semibold leading-[18px] text-white">{c.user.role.label}</span>}
                    <time className="text-sm text-ink-subtle">{dateTime.format(c.createdAt)}</time>
                    {viewer && (viewer.id === c.userId || viewer.role === "admin") && (
                      <span className="ml-auto">
                        <DeleteCommentButton commentId={c.id} />
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 whitespace-pre-line break-words text-[15px] text-ink">{c.body}</p>
                </div>
              </div>
            );
          })}

          {report.status.code === "SELESAI" && (report.rating || isOwner) && (
            <div className="border-t border-black/[0.06] px-4 py-4">
              <SectionLabel>Penilaian pelapor</SectionLabel>
              {report.rating ? (
                <div className="mt-2">
                  <div className="flex items-center gap-2">
                    <Stars score={report.rating.score} />
                    <span className="font-mono text-sm text-ink">{report.rating.score}/5</span>
                  </div>
                  {report.rating.review && <p className="mt-1 text-ink">&ldquo;{report.rating.review}&rdquo;</p>}
                </div>
              ) : (
                <div className="mt-2">
                  <p className="mb-3 text-sm text-ink-muted">Laporanmu sudah selesai. Seberapa puas kamu dengan penanganannya?</p>
                  <RatingForm reportId={report.id} />
                </div>
              )}
            </div>
          )}

          {/* Balas */}
          <div id="balas" className="scroll-mt-24 border-t border-black/[0.06] bg-white/50 px-4 py-3">
            <h2 id="diskusi" className="sr-only">
              Balas laporan
            </h2>
            {viewer ? (
              <CommentForm reportId={report.id} />
            ) : (
              <p className="text-sm text-ink-muted">
                <Link href="/masuk" className="font-semibold text-brand-700 underline">
                  Masuk
                </Link>{" "}
                untuk membalas atau mendukung laporan ini.
              </p>
            )}
          </div>
        </section>

        {/* ---------- Samping ---------- */}
        <aside className="space-y-4">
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
            <Card className="overflow-hidden p-1">
              <div className="h-56 overflow-hidden rounded-xl">
                <ReportsMap
                  zoom={17}
                  points={[{ ticketCode: report.ticketCode, title: report.title, lat, lng, statusCode: report.status.code, statusName: report.status.name, categoryName: report.category.name }]}
                />
              </div>
              <a
                href={`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=18/${lat}/${lng}`}
                target="_blank"
                rel="noreferrer"
                className="block px-3 py-2.5 text-sm font-semibold text-brand-700 hover:underline"
              >
                Buka di peta besar ↗
              </a>
            </Card>
          )}

          <Card>
            <SectionLabel className="px-4 pb-1 pt-3">Data laporan</SectionLabel>
            <dl className="text-sm">
              {[
                ["Kategori", report.category.name],
                ["Ditangani oleh", report.category.agency?.name ?? "-"],
                ["Wilayah", report.area?.name ?? "-"],
                ["Alamat / patokan", report.address ?? "-"],
                ["Pelapor", reporter],
                ...(isStaff ? [["Petugas", report.assignedTo?.name ?? "Belum ditugaskan"], ["Tampil di publik", report.isPublic ? "Ya" : "Tidak"]] : []),
                ["Target respons", `${report.category.slaHours} jam`],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 border-t border-black/[0.06] px-4 py-2.5 first:border-t-0">
                  <dt className="text-ink-subtle">{k}</dt>
                  <dd className="text-right font-medium text-ink">{v}</dd>
                </div>
              ))}
            </dl>
          </Card>
        </aside>
      </div>
    </main>
  );
}
