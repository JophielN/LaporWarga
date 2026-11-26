import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/dal";
import { canViewReport, reporterName } from "@/lib/reports";
import { ReportsMap } from "@/components/map";
import { Card, StatusBadge } from "@/components/ui";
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

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:py-10">
      {baru && isOwner && (
        <div role="status" className="mb-6 rounded-2xl border border-brand-200 bg-brand-50 p-5">
          <p className="font-semibold text-brand-900">Laporan terkirim. Terima kasih!</p>
          <p className="mt-1 text-sm text-brand-700">
            Simpan nomor tiketmu: <span className="font-mono font-bold">{report.ticketCode}</span>. Petugas akan memverifikasi dalam {report.category.slaHours} jam.
          </p>
        </div>
      )}

      <Link href={backHref} className="text-sm font-medium text-brand-700 hover:underline">
        ← {backLabel}
      </Link>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-sm text-neutral-500">{report.ticketCode}</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-neutral-900 sm:text-3xl">{report.title}</h1>
        </div>
        <StatusBadge code={report.status.code} name={report.status.name} />
      </div>

      <div className="mt-4">
        <UpvoteButton
          reportId={report.id}
          count={report._count.upvotes}
          active={!!myUpvote}
          mode={!viewer ? "guest" : isOwner ? "owner" : "can-vote"}
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-6">
          {evidence.length > 0 && (
            <div className={`grid gap-2 ${evidence.length === 1 ? "grid-cols-1" : "grid-cols-2"}`}>
              {evidence.map((p, i) => (
                <a key={p.id} href={p.url} target="_blank" rel="noreferrer" className={`overflow-hidden rounded-2xl bg-neutral-200 ${evidence.length === 3 && i === 0 ? "col-span-2" : ""}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.url} alt={`Foto laporan ${i + 1}`} className="aspect-video size-full object-cover" />
                </a>
              ))}
            </div>
          )}

          <Card className="p-5 sm:p-6">
            <h2 className="font-semibold text-neutral-900">Deskripsi</h2>
            <p className="mt-2 whitespace-pre-line text-neutral-700">{report.description}</p>
          </Card>

          {proof.length > 0 && (
            <Card className="p-5 sm:p-6">
              <h2 className="font-semibold text-neutral-900">Foto bukti penyelesaian</h2>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {proof.map((p) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={p.id} src={p.url} alt="Bukti penyelesaian" className="aspect-video w-full rounded-xl object-cover" />
                ))}
              </div>
            </Card>
          )}

          <Card className="p-5 sm:p-6">
            <h2 className="font-semibold text-neutral-900">Perjalanan laporan</h2>
            <ol className="mt-4 space-y-0">
              {report.history.map((h, i) => {
                const last = i === report.history.length - 1;
                return (
                  <li key={h.id} className="relative flex gap-4 pb-6 last:pb-0">
                    {!last && <span className="absolute left-[7px] top-5 h-full w-px bg-neutral-200" aria-hidden />}
                    <span className={`relative mt-1 size-[15px] shrink-0 rounded-full border-[3px] ${last ? "border-brand-600 bg-brand-100" : "border-neutral-300 bg-white"}`} aria-hidden />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge code={h.toStatus.code} name={h.toStatus.name} />
                        <time className="text-xs text-neutral-500">{dateTime.format(h.createdAt)}</time>
                      </div>
                      {h.note && <p className="mt-1.5 text-sm text-neutral-700">{h.note}</p>}
                      <p className="mt-1 text-xs text-neutral-500">
                        oleh {h.changedBy.role.name === "warga" ? "pelapor" : `${h.changedBy.name} (${h.changedBy.role.name})`}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </Card>

          {report.status.code === "SELESAI" && (report.rating || isOwner) && (
            <Card className="p-5 sm:p-6">
              <h2 className="font-semibold text-neutral-900">Penilaian pelapor</h2>
              {report.rating ? (
                <div className="mt-3">
                  <div className="flex items-center gap-2">
                    <Stars score={report.rating.score} />
                    <span className="text-sm font-medium text-neutral-700">{report.rating.score}/5</span>
                  </div>
                  {report.rating.review && <p className="mt-2 text-sm text-neutral-700">&ldquo;{report.rating.review}&rdquo;</p>}
                </div>
              ) : (
                <div className="mt-3">
                  <p className="mb-3 text-sm text-neutral-600">Laporanmu sudah selesai. Seberapa puas kamu dengan penanganannya?</p>
                  <RatingForm reportId={report.id} />
                </div>
              )}
            </Card>
          )}

          <Card className="p-5 sm:p-6">
            <h2 id="diskusi" className="scroll-mt-24 font-semibold text-neutral-900">Diskusi <span className="font-normal text-neutral-500">({report.comments.length})</span></h2>
            <ul className="mt-4 space-y-4">
              {report.comments.map((c) => {
                const staffComment = c.user.role.name !== "warga";
                return (
                  <li key={c.id} className="flex gap-3">
                    <span
                      className={`grid size-8 shrink-0 place-items-center rounded-full text-xs font-bold ${staffComment ? "bg-brand-600 text-white" : "bg-neutral-200 text-neutral-700"}`}
                      aria-hidden
                    >
                      {commentAuthor(c).charAt(0).toUpperCase()}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="text-sm font-semibold text-neutral-900">{commentAuthor(c)}</span>
                        {staffComment && <span className="rounded bg-brand-100 px-1.5 py-0.5 text-[11px] font-semibold text-brand-800">{c.user.role.label}</span>}
                        <time className="text-xs text-neutral-500">{dateTime.format(c.createdAt)}</time>
                        {viewer && (viewer.id === c.userId || viewer.role === "admin") && (
                          <span className="ml-auto"><DeleteCommentButton commentId={c.id} /></span>
                        )}
                      </div>
                      <p className="mt-1 whitespace-pre-line break-words text-sm text-neutral-700">{c.body}</p>
                    </div>
                  </li>
                );
              })}
              {report.comments.length === 0 && <li className="text-sm text-neutral-500">Belum ada komentar.</li>}
            </ul>
            <div className="mt-5 border-t border-black/5 pt-4">
              {viewer ? (
                <CommentForm reportId={report.id} />
              ) : (
                <p className="text-sm text-neutral-600">
                  <Link href="/masuk" className="font-semibold text-brand-700 hover:underline">Masuk</Link> untuk ikut berdiskusi.
                </p>
              )}
            </div>
          </Card>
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
                className="block border-t border-black/5 px-4 py-2.5 text-sm font-medium text-brand-700 hover:bg-neutral-50"
              >
                Buka di peta besar ↗
              </a>
            </Card>
          )}

          <Card className="p-5">
            <dl className="space-y-3 text-sm">
              {[
                ["Kategori", `${report.category.icon ?? ""} ${report.category.name}`],
                ["Ditangani oleh", report.category.agency?.name ?? "-"],
                ["Wilayah", report.area?.name ?? "-"],
                ["Alamat / patokan", report.address ?? "-"],
                ["Pelapor", reporterName(report, viewer)],
                ...(isStaff ? [["Petugas", report.assignedTo?.name ?? "Belum ditugaskan"], ["Tampil di publik", report.isPublic ? "Ya" : "Tidak"]] : []),
                ["Dilaporkan", dateTime.format(report.createdAt)],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4">
                  <dt className="text-neutral-500">{k}</dt>
                  <dd className="text-right font-medium text-neutral-900">{v}</dd>
                </div>
              ))}
            </dl>
          </Card>
        </aside>
      </div>
    </main>
  );
}
