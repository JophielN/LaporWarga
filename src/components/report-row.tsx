import type { ReactNode } from "react";
import Link from "next/link";
import { CategoryIcon } from "@/components/category-icon";
import { STATUS_COLOR, StatusBadge, TicketStamp } from "@/components/ui";

/**
 * Satu baris laporan bergaya papan pengumuman: penanda warna status di kiri, foto,
 * nomor tiket bercap, status, judul, dan keterangan. Dipakai di beranda dan daftar laporan.
 */
export function ReportRow({
  href,
  ticketCode,
  title,
  meta,
  status,
  photoUrl,
  categorySlug,
  description,
  actions,
}: {
  href: string;
  ticketCode: string;
  title: string;
  meta: ReactNode;
  status: { code: string; name: string };
  photoUrl?: string | null;
  categorySlug: string;
  description?: string;
  actions?: ReactNode;
}) {
  const bar = (STATUS_COLOR[status.code] ?? { bar: "bg-ink-subtle" }).bar;
  return (
    <article className="relative flex gap-3 border-b border-ink py-4 pr-4 transition-colors hover:bg-ink/[0.03] sm:gap-4">
      <span className={`w-1.5 shrink-0 self-stretch ${bar}`} aria-hidden />
      <div className="size-[72px] shrink-0 overflow-hidden border border-ink bg-neutral-200 sm:size-20">
        {photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photoUrl} alt="" loading="lazy" className="size-full object-cover" />
        ) : (
          <span className="grid size-full place-items-center text-ink-muted">
            <CategoryIcon slug={categorySlug} className="size-8" />
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <TicketStamp code={ticketCode} />
          <StatusBadge code={status.code} name={status.name} />
        </div>
        <h3 className="mt-1.5 text-[16px] font-semibold leading-snug text-ink [overflow-wrap:anywhere]">
          {/* Tautan "melar" menutupi seluruh baris; tombol aksi ada di atasnya (z-10). */}
          <Link href={href} className="after:absolute after:inset-0 after:content-['']">
            {title}
          </Link>
        </h3>
        {description && <p className="mt-1 line-clamp-2 text-[15px] leading-relaxed text-ink-muted [overflow-wrap:anywhere]">{description}</p>}
        <p className="mt-1 truncate text-[13px] text-ink-subtle">{meta}</p>
        {actions && <div className="relative z-10 -ml-2 mt-1.5 flex w-fit items-center gap-1">{actions}</div>}
      </div>
    </article>
  );
}
