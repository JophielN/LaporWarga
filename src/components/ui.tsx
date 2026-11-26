import type { ReactNode } from "react";

const STATUS_STYLE: Record<string, string> = {
  DITERIMA: "bg-sky-50 text-sky-700 ring-sky-200",
  DIVERIFIKASI: "bg-violet-50 text-violet-700 ring-violet-200",
  DIPROSES: "bg-amber-50 text-amber-800 ring-amber-200",
  SELESAI: "bg-brand-50 text-brand-700 ring-brand-200",
  DITOLAK: "bg-red-50 text-red-700 ring-red-200",
};

export function StatusBadge({ code, name }: { code: string; name: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${STATUS_STYLE[code] ?? "bg-neutral-100 text-neutral-700 ring-neutral-200"}`}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {name}
    </span>
  );
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-neutral-900">{title}</h1>
        {subtitle && <p className="mt-1 text-neutral-600">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-line-soft bg-surface shadow-sm ${className}`}>{children}</div>;
}

/* ---------- Tombol & field ----------
 * Dipakai sebagai kelas (bukan komponen) supaya bisa dipasang di <button>, <Link>, maupun <a>,
 * baik di server component maupun client component.
 *
 *   <button className={btn()}>Kirim</button>
 *   <Link href="/lapor" className={btn({ size: "sm" })}>+ Buat laporan</Link>
 *   <input className={field()} />
 */

export type ButtonVariant = "primary" | "secondary" | "dark" | "danger" | "ghost";
export type ButtonSize = "sm" | "md" | "lg";

const BTN_BASE =
  "inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-60";

const BTN_VARIANT: Record<ButtonVariant, string> = {
  primary: "bg-brand-600 text-white hover:bg-brand-700",
  secondary: "border border-line bg-surface text-ink hover:bg-canvas",
  dark: "bg-ink text-white hover:bg-ink-muted",
  danger: "bg-red-600 text-white hover:bg-red-700",
  ghost: "text-ink-muted hover:bg-canvas hover:text-ink",
};

// Tinggi minimal 40/44/48px supaya nyaman diketuk di HP.
const BTN_SIZE: Record<ButtonSize, string> = {
  sm: "min-h-10 px-3.5 text-sm",
  md: "min-h-11 px-4 text-sm",
  lg: "min-h-12 px-5 text-base",
};

export function btn({
  variant = "primary",
  size = "md",
  block = false,
  className = "",
}: { variant?: ButtonVariant; size?: ButtonSize; block?: boolean; className?: string } = {}) {
  return `${BTN_BASE} ${BTN_VARIANT[variant]} ${BTN_SIZE[size]}${block ? " w-full" : ""}${className ? ` ${className}` : ""}`;
}

const FIELD_BASE =
  "block w-full rounded-xl border border-line bg-surface text-ink outline-none transition-colors duration-150 placeholder:text-ink-subtle focus:border-brand-500 focus:ring-4 focus:ring-brand-100 disabled:cursor-not-allowed disabled:bg-canvas aria-invalid:border-red-500 aria-invalid:focus:ring-red-100";

/** Kelas untuk <input>, <select>, dan <textarea>. `sm` untuk form padat (admin, panel petugas). */
export function field({ size = "md", className = "" }: { size?: "sm" | "md"; className?: string } = {}) {
  const s = size === "sm" ? "px-3 py-2 text-sm" : "px-3.5 py-2.5 text-[15px]";
  return `${FIELD_BASE} ${s}${className ? ` ${className}` : ""}`;
}

const dateFmt = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" });
export const formatDate = (d: Date) => dateFmt.format(d);

/** Waktu singkat ala feed: "baru saja", "5 mnt", "3 j", "2 hr", lalu tanggal. */
export function timeAgo(d: Date, now = Date.now()) {
  const min = Math.floor((now - d.getTime()) / 60000);
  if (min < 1) return "baru saja";
  if (min < 60) return `${min} mnt`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} j`;
  const days = Math.floor(h / 24);
  if (days < 7) return `${days} hr`;
  return formatDate(d);
}

const AVATAR_TONES = [
  "bg-brand-100 text-brand-800",
  "bg-amber-100 text-amber-900",
  "bg-sky-100 text-sky-900",
  "bg-violet-100 text-violet-900",
  "bg-rose-100 text-rose-900",
  "bg-teal-100 text-teal-900",
];

/** Avatar inisial. Pelapor anonim selalu abu-abu tanpa inisial supaya tidak bisa dikaitkan antar laporan. */
export function Avatar({ name, seed, anonymous = false, className = "size-10" }: { name: string; seed: number; anonymous?: boolean; className?: string }) {
  if (anonymous) {
    return (
      <span className={`grid shrink-0 place-items-center rounded-full bg-neutral-200 text-neutral-500 ${className}`} aria-hidden>
        <svg viewBox="0 0 24 24" className="size-1/2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="8" r="4" />
          <path d="M4 21a8 8 0 0 1 16 0" />
        </svg>
      </span>
    );
  }
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
  return (
    <span className={`grid shrink-0 place-items-center rounded-full text-sm font-bold ${AVATAR_TONES[seed % AVATAR_TONES.length]} ${className}`} aria-hidden>
      {initials || "?"}
    </span>
  );
}
