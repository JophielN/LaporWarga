import type { CSSProperties, ReactNode } from "react";
import { TextReveal } from "@/components/affectui/text-reveal";

/* Gaya "Utas Warga": panel kaca (kelas `glass`) di atas peta, sudut membulat, hijau untuk aksi. */

/** Warna tiap status: `dot` untuk titik/penanda, `text` untuk tulisan, `soft` untuk latar label. */
export const STATUS_COLOR: Record<string, { dot: string; text: string; soft: string; bar: string }> = {
  DITERIMA: { dot: "bg-st-diterima", text: "text-st-diterima", soft: "bg-st-diterima/12", bar: "bg-st-diterima" },
  DIVERIFIKASI: { dot: "bg-st-verifikasi", text: "text-st-verifikasi", soft: "bg-st-verifikasi/12", bar: "bg-st-verifikasi" },
  DIPROSES: { dot: "bg-st-diproses", text: "text-st-diproses-ink", soft: "bg-st-diproses/14", bar: "bg-st-diproses" },
  SELESAI: { dot: "bg-st-selesai", text: "text-st-selesai", soft: "bg-st-selesai/12", bar: "bg-st-selesai" },
  DITOLAK: { dot: "bg-st-ditolak", text: "text-st-ditolak", soft: "bg-st-ditolak/12", bar: "bg-st-ditolak" },
};
const STATUS_FALLBACK = { dot: "bg-ink-subtle", text: "text-ink-muted", soft: "bg-neutral-100", bar: "bg-ink-subtle" };

export function StatusBadge({ code, name }: { code: string; name: string }) {
  const c = STATUS_COLOR[code] ?? STATUS_FALLBACK;
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${c.soft} ${c.text}`}>
      <span className={`size-1.5 rounded-full ${c.dot}`} aria-hidden />
      {name}
    </span>
  );
}

/** Nomor tiket dengan huruf mono. */
export function TicketStamp({ code, size = "sm", label }: { code: string; size?: "sm" | "lg"; label?: string }) {
  return (
    <span className={`whitespace-nowrap font-mono text-ink-subtle ${size === "lg" ? "text-sm" : "text-xs"}`}>
      {label ? `${label} ${code}` : code}
    </span>
  );
}

export function PageHeader({ title, subtitle, action }: { title: ReactNode; subtitle?: ReactNode; action?: ReactNode }) {
  return (
    <div className="aui-still glass mb-5 flex flex-wrap items-end justify-between gap-4 rounded-2xl px-5 py-4">
      <div>
        {/* Teks biasa muncul per kata seperti di Dashboard; elemen lain ditampilkan apa adanya. */}
        <h1 className="text-2xl font-semibold tracking-tight text-ink">
          {typeof title === "string" ? <TextReveal as="span" text={title} duration={500} /> : title}
        </h1>
        {subtitle && (
          <p className="mt-0.5 text-ink-muted">
            {typeof subtitle === "string" ? <TextReveal as="span" text={subtitle} duration={500} delay={80} /> : subtitle}
          </p>
        )}
      </div>
      {action}
    </div>
  );
}

/** Panel kaca. */
export function Card({ children, className = "", style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  return <div className={`glass rounded-2xl ${className}`} style={style}>{children}</div>;
}

/** Judul bagian kecil. */
export function SectionLabel({ children, className = "", id }: { children: ReactNode; className?: string; id?: string }) {
  return (
    <h2 id={id} className={`text-base font-semibold text-ink ${className}`}>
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
  "inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-60";

const BTN_VARIANT: Record<ButtonVariant, string> = {
  primary: "bg-brand-600 text-white shadow-sm shadow-brand-900/20 hover:bg-brand-700",
  // Aksi warga yang sering (Dukung): hijau juga, supaya hanya ada satu warna aksi.
  accent: "bg-brand-600 text-white hover:bg-brand-700",
  secondary: "border border-line bg-white/70 text-ink hover:bg-white",
  dark: "bg-ink text-white hover:bg-neutral-800",
  danger: "bg-st-ditolak text-white hover:bg-[#a33024]",
  ghost: "text-ink-muted hover:bg-black/5 hover:text-ink",
};

// Tinggi minimal 40/44/48px supaya nyaman diketuk di HP.
const BTN_SIZE: Record<ButtonSize, string> = {
  sm: "min-h-10 px-3.5 text-sm",
  md: "min-h-11 px-4 text-[15px]",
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
  "block w-full rounded-xl border border-line bg-white/85 text-ink outline-none transition-shadow duration-150 placeholder:text-ink-subtle focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15 disabled:cursor-not-allowed disabled:bg-neutral-100 aria-invalid:border-st-ditolak";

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
  "bg-sky-100 text-sky-900",
  "bg-violet-100 text-violet-900",
  "bg-amber-100 text-amber-900",
  "bg-rose-100 text-rose-900",
  "bg-teal-100 text-teal-900",
];

/** Avatar inisial. Pelapor anonim selalu abu-abu tanpa inisial supaya tidak bisa dikaitkan antar laporan. */
export function Avatar({ name, seed, anonymous = false, className = "size-10" }: { name: string; seed: number; anonymous?: boolean; className?: string }) {
  if (anonymous) {
    return (
      <span className={`grid shrink-0 place-items-center rounded-full bg-neutral-200 text-ink-subtle ${className}`} aria-hidden>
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
    <span className={`grid shrink-0 place-items-center rounded-full text-sm font-semibold ${AVATAR_TONES[seed % AVATAR_TONES.length]} ${className}`} aria-hidden>
      {initials || "?"}
    </span>
  );
}

/** Berapa hari penuh sejak tanggal tertentu. */
export function daysSince(d: Date, now = Date.now()) {
  return Math.floor((now - d.getTime()) / 86_400_000);
}
