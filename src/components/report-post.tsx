import type { ReactNode } from "react";
import Link from "next/link";
import { Avatar, StatusBadge, TicketStamp, formatDate, timeAgo } from "@/components/ui";

export type PostReply = {
  name: string;
  roleLabel: string;
  text: string | null;
  createdAt: Date;
  status?: { code: string; name: string } | null;
};

/**
 * Satu laporan bergaya utas: avatar di kiri, nama dan waktu, label status dan nomor tiket,
 * isi, foto, lalu ikon aksi. Kabar terbaru dari petugas bisa ditampilkan sebagai balasan
 * yang tersambung garis utas ke avatar pelapor.
 */
export function ReportPost({
  href,
  ticketCode,
  title,
  description,
  status,
  photos = [],
  place,
  createdAt,
  author,
  actions,
  reply,
  tag,
}: {
  href: string;
  ticketCode: string;
  title: string;
  description?: string;
  status: { code: string; name: string };
  photos?: string[];
  place?: string | null;
  createdAt: Date;
  author: { name: string; seed: number; anonymous: boolean };
  actions?: ReactNode;
  reply?: PostReply | null;
  tag?: ReactNode;
}) {
  return (
    <article className="relative border-b border-black/[0.06] px-4 pb-3 pt-3.5 last:border-b-0">
      <div className="grid grid-cols-[40px_minmax(0,1fr)] gap-x-3">
        <div className="flex flex-col items-center">
          <Avatar name={author.name} seed={author.seed} anonymous={author.anonymous} />
          {reply && <span className="mt-1.5 min-h-4 w-0.5 flex-1 rounded-full bg-ink/20" aria-hidden />}
        </div>

        <div className="min-w-0 pb-1">
          <div className="flex items-baseline gap-2">
            <span className="truncate font-semibold text-ink">{author.name}</span>
            <time dateTime={createdAt.toISOString()} title={formatDate(createdAt)} className="shrink-0 text-sm text-ink-subtle">
              {timeAgo(createdAt)}
            </time>
            {place && <span className="ml-auto truncate font-mono text-xs text-ink-subtle">{place}</span>}
          </div>

          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
            <StatusBadge code={status.code} name={status.name} />
            <TicketStamp code={ticketCode} />
            {tag}
          </div>

          <h3 className="mt-1.5 text-[15px] font-semibold leading-snug text-ink [overflow-wrap:anywhere]">
            {/* Tautan "melar" menutupi seluruh post; tombol aksi ada di atasnya (z-10). */}
            <Link href={href} className="after:absolute after:inset-0 after:content-['']">
              {title}
            </Link>
          </h3>
          {description && <p className="mt-0.5 line-clamp-3 text-[15px] leading-relaxed text-ink-muted [overflow-wrap:anywhere]">{description}</p>}

          {photos.length > 0 && <PhotoGrid photos={photos} />}

          {actions && <div className="relative z-10 -ml-2 mt-1.5 flex w-fit items-center gap-1">{actions}</div>}
        </div>

        {reply && (
          <>
            <div className="flex justify-center pt-2">
              <span className="grid size-8 place-items-center rounded-full bg-brand-600 text-xs font-semibold text-white" aria-hidden>
                {reply.name.charAt(0).toUpperCase()}
              </span>
            </div>
            <div className="min-w-0 pt-2">
              <div className="flex flex-wrap items-baseline gap-x-2">
                <span className="font-semibold text-ink">{reply.name}</span>
                <span className="rounded bg-brand-600 px-1.5 text-[11px] font-semibold leading-[18px] text-white">{reply.roleLabel}</span>
                <span className="text-sm text-ink-subtle">{timeAgo(reply.createdAt)}</span>
              </div>
              {reply.status && (
                <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-sm text-ink-subtle">
                  mengubah status jadi <StatusBadge code={reply.status.code} name={reply.status.name} />
                </p>
              )}
              {reply.text && <p className="mt-0.5 line-clamp-2 text-[15px] text-ink [overflow-wrap:anywhere]">{reply.text}</p>}
            </div>
          </>
        )}
      </div>
    </article>
  );
}

function PhotoGrid({ photos }: { photos: string[] }) {
  /* eslint-disable @next/next/no-img-element */
  if (photos.length === 1) {
    return (
      <div className="mt-2.5 overflow-hidden rounded-xl border border-black/5 bg-neutral-100">
        <img src={photos[0]} alt="" loading="lazy" className="max-h-[360px] w-full object-cover" />
      </div>
    );
  }
  return (
    <div className={`mt-2.5 grid aspect-[16/10] grid-cols-2 gap-0.5 overflow-hidden rounded-xl border border-black/5 bg-neutral-100 ${photos.length > 2 ? "grid-rows-2" : ""}`}>
      {photos.map((url, i) => (
        <img key={url} src={url} alt="" loading="lazy" className={`size-full object-cover ${photos.length === 3 && i === 0 ? "row-span-2" : ""}`} />
      ))}
    </div>
  );
  /* eslint-enable @next/next/no-img-element */
}
