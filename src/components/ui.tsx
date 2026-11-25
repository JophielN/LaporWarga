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
  return <div className={`rounded-2xl border border-black/5 bg-white shadow-sm ${className}`}>{children}</div>;
}

export function ComingSoon({ children }: { children: ReactNode }) {
  return (
    <span
      title="Tersedia di Tahap 2"
      className="inline-flex cursor-not-allowed items-center gap-2 rounded-xl bg-brand-600/60 px-4 py-2.5 text-sm font-semibold text-white"
    >
      {children}
      <span className="rounded-md bg-white/25 px-1.5 py-0.5 text-[10px] uppercase tracking-wide">Tahap 2</span>
    </span>
  );
}

const dateFmt = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" });
export const formatDate = (d: Date) => dateFmt.format(d);
