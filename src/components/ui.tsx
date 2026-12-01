import type { ReactNode } from "react";

/* Gaya "Papan Warga": huruf rambu (font-display), garis tinta tegas, sudut siku, tanpa bayangan. */

/** Warna tiap status: `bar` untuk penanda warna, `text` untuk tulisan di atas kertas. */
export const STATUS_COLOR: Record<string, { bar: string; text: string }> = {
  DITERIMA: { bar: "bg-st-diterima", text: "text-st-diterima" },
  DIVERIFIKASI: { bar: "bg-st-verifikasi", text: "text-st-verifikasi" },
  DIPROSES: { bar: "bg-st-diproses", text: "text-st-diproses-ink" },
  SELESAI: { bar: "bg-st-selesai", text: "text-st-selesai" },
  DITOLAK: { bar: "bg-st-ditolak", text: "text-st-ditolak" },
};
const STATUS_FALLBACK = { bar: "bg-ink-subtle", text: "text-ink-muted" };

export function StatusBadge({ code, name }: { code: string; name: string }) {
  const c = STATUS_COLOR[code] ?? STATUS_FALLBACK;
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap font-display text-[13px] font-bold uppercase tracking-[0.08em] ${c.text}`}>
      <span className={`size-2 ${c.bar}`} aria-hidden />
      {name}
    </span>
  );
}

/** Nomor tiket bergaya cap stempel. */
export function TicketStamp({ code, size = "sm", label }: { code: string; size?: "sm" | "lg"; label?: string }) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap border-ink font-display font-semibold uppercase tracking-[0.06em] text-ink ${
        size === "lg" ? "border-2 px-2 py-0.5 text-base" : "border px-1.5 text-[13px] leading-5"
      }`}
    >
      {label ? `${label} ${code}` : code}
    </span>
  );
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b-2 border-ink pb-4">
      <div>
        <h1 className="font-display text-4xl font-extrabold uppercase leading-none tracking-[0.01em] text-ink">{title}</h1>
        {subtitle && <p className="mt-2 text-ink-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`border-[1.5px] border-ink bg-surface ${className}`}>{children}</div>;
}

/** Judul bagian kecil bergaya label rambu, mis. "KRONOLOGI". */
export function SectionLabel({ children, className = "", id }: { children: ReactNode; className?: string; id?: string }) {
  return (
    <h2 id={id} className={`font-display text-lg font-bold uppercase tracking-[0.08em] text-ink ${className}`}>
      {children}
    </h2>
  );
}

/* ---------- Tombol & field ----------
 * Dipakai sebagai kelas (bukan komponen) supaya bisa dipasang di <button>, <Link>, maupun <a>,
 * baik di server component maupun client component.
 *
 *   <button className={btn()}>Kirim</button>
 *   <Link href="/lapor" className={btn({ size: "sm" })}>+ Buat laporan</Link>
 *   <input className={field()} />
 */

export type ButtonVariant = "primary" | "accent" | "secondary" | "dark" | "danger" | "ghost";
export type ButtonSize = "sm" | "md" | "lg";

const BTN_BASE =
  "inline-flex items-center justify-center gap-2 font-display font-bold uppercase tracking-[0.08em] transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-60";

const BTN_VARIANT: Record<ButtonVariant, string> = {
  // Tombol utama: blok tinta dengan tulisan kuning rambu.
  primary: "border-[1.5px] border-ink bg-ink text-accent-400 hover:bg-brand-800",
  // Kuning rambu, untuk aksi warga yang paling sering (Lapor, Dukung).
  accent: "border-[1.5px] border-ink bg-accent-400 text-ink hover:bg-accent-500",
  secondary: "border-[1.5px] border-ink bg-transparent text-ink hover:bg-ink/5",
  dark: "border-[1.5px] border-ink bg-ink text-canvas hover:bg-brand-800",
  danger: "border-[1.5px] border-st-ditolak bg-st-ditolak text-white hover:bg-[#9a2d18]",
  ghost: "font-sans normal-case tracking-normal font-semibold text-ink-muted hover:bg-ink/5 hover:text-ink",
};

// Tinggi minimal 40/44/48px supaya nyaman diketuk di HP.
const BTN_SIZE: Record<ButtonSize, string> = {
  sm: "min-h-10 px-3.5 text-[15px]",
  md: "min-h-11 px-4 text-base",
  lg: "min-h-12 px-5 text-lg",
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
  "block w-full border-[1.5px] border-ink bg-surface text-ink outline-none transition-shadow duration-150 placeholder:text-ink-subtle focus:shadow-[0_0_0_3px_var(--color-accent-400)] disabled:cursor-not-allowed disabled:border-neutral-300 disabled:bg-canvas aria-invalid:border-st-ditolak";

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
  "bg-brand-100 text-brand-900",
  "bg-accent-400 text-ink",
  "bg-sky-200 text-sky-950",
  "bg-violet-200 text-violet-950",
  "bg-orange-200 text-orange-950",
  "bg-neutral-200 text-ink",
];

/** Avatar inisial. Pelapor anonim selalu abu-abu tanpa inisial supaya tidak bisa dikaitkan antar laporan. */
export function Avatar({ name, seed, anonymous = false, className = "size-10" }: { name: string; seed: number; anonymous?: boolean; className?: string }) {
  if (anonymous) {
    return (
      <span className={`grid shrink-0 place-items-center border-[1.5px] border-ink bg-neutral-200 text-ink-muted ${className}`} aria-hidden>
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
    <span className={`grid shrink-0 place-items-center border-[1.5px] border-ink font-display text-base font-bold ${AVATAR_TONES[seed % AVATAR_TONES.length]} ${className}`} aria-hidden>
      {initials || "?"}
    </span>
  );
}
