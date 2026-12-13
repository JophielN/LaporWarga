import type { CSSProperties, ReactNode } from "react";

// Grafik sederhana tanpa library: satu seri per grafik, satu warna (brand),
// tooltip saat hover, dan tabel data untuk pembaca layar / salin angka.

/** Kotak angka. `index` mengatur urutan animasi masuk (motion gaya affectUI). */
export function KpiTile({ label, value, hint, index }: { label: string; value: ReactNode; hint?: string; index?: number }) {
  return (
    <div
      className={`rounded-2xl border border-black/5 bg-white p-5 shadow-sm ${index !== undefined ? "aui-rise" : ""}`}
      style={index !== undefined ? ({ "--i": index } as CSSProperties) : undefined}
    >
      <p className="text-sm text-neutral-600">{label}</p>
      <p className="mt-1 text-3xl font-bold tracking-tight text-neutral-900">{value}</p>
      {hint && <p className="mt-1 text-xs text-neutral-500">{hint}</p>}
    </div>
  );
}

type Row = { label: string; value: number; color?: string };

function DataTable({ rows, unit }: { rows: Row[]; unit: string }) {
  return (
    <details className="mt-4 text-sm">
      <summary className="cursor-pointer text-xs font-medium text-neutral-500 hover:text-neutral-800">Lihat tabel</summary>
      <table className="mt-2 w-full text-left">
        <tbody className="divide-y divide-black/5">
          {rows.map((r) => (
            <tr key={r.label}>
              <td className="py-1.5 text-neutral-700">{r.label}</td>
              <td className="py-1.5 text-right font-medium tabular-nums text-neutral-900">{r.value} {unit}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

/** Batang horizontal: perbandingan besaran antar-item (diurutkan oleh pemanggil). */
export function BarList({ title, rows, unit = "laporan" }: { title: string; rows: Row[]; unit?: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <section className="rounded-2xl border border-black/5 bg-white p-5 shadow-sm">
      <h2 className="mb-4 font-semibold text-neutral-900">{title}</h2>
      {rows.length === 0 ? (
        <p className="text-sm text-neutral-500">Belum ada data.</p>
      ) : (
        <ul className="space-y-3">
          {rows.map((r, i) => (
            <li key={r.label} className="group" title={`${r.label}: ${r.value} ${unit}`}>
              <div className="mb-1 flex justify-between gap-3 text-sm">
                <span className="truncate text-neutral-700">{r.label}</span>
                <span className="font-semibold tabular-nums text-neutral-900">{r.value}</span>
              </div>
              <div className="h-2.5 rounded-full bg-neutral-100">
                <div
                  className="aui-grow-x h-full rounded-full transition-[filter] group-hover:brightness-110"
                  style={{ width: `${(r.value / max) * 100}%`, minWidth: r.value > 0 ? 6 : 0, background: r.color ?? "var(--color-brand-600)", "--i": i } as CSSProperties}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
      {rows.length > 0 && <DataTable rows={rows} unit={unit} />}
    </section>
  );
}

/** Kolom per hari untuk tren jumlah laporan. */
export function DailyColumns({ title, rows, unit = "laporan" }: { title: string; rows: Row[]; unit?: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  const total = rows.reduce((a, r) => a + r.value, 0);
  // Garis bantu di angka bulat agar tinggi kolom mudah dibaca.
  const step = max <= 5 ? 1 : max <= 10 ? 2 : Math.ceil(max / 5);
  const top = Math.ceil(max / step) * step;
  const ticks = Array.from({ length: top / step + 1 }, (_, i) => i * step);

  return (
    <section className="rounded-2xl border border-black/5 bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-baseline justify-between gap-3">
        <h2 className="font-semibold text-neutral-900">{title}</h2>
        <p className="text-sm text-neutral-500">{total} {unit} total</p>
      </div>
      <div className="flex gap-2">
        <div className="relative h-40 w-6 shrink-0 text-right text-[11px] tabular-nums text-neutral-400" aria-hidden>
          {ticks.map((t) => (
            <span key={t} className="absolute right-0" style={{ bottom: `${(t / top) * 100}%`, transform: "translateY(50%)" }}>
              {t}
            </span>
          ))}
        </div>
        <div className="relative h-40 flex-1">
          {ticks.map((t) => (
            <div key={t} className="absolute inset-x-0 border-t border-neutral-100" style={{ bottom: `${(t / top) * 100}%` }} aria-hidden />
          ))}
          <div className="absolute inset-0 flex items-end gap-[2px]">
            {rows.map((r, i) => (
              <div key={r.label} className="group relative flex h-full flex-1 items-end">
                <div
                  className="aui-grow-y w-full rounded-t-[3px] bg-brand-600 group-hover:bg-brand-500"
                  style={{ height: `${(r.value / top) * 100}%`, minHeight: r.value > 0 ? 3 : 0, "--i": i } as CSSProperties}
                />
                {/* Area hover setinggi grafik supaya mudah disentuh */}
                <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-neutral-900 px-2 py-1 text-xs text-white shadow group-hover:block">
                  {r.label}: <b>{r.value}</b>
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="ml-8 mt-1.5 flex justify-between text-[11px] text-neutral-400" aria-hidden>
        <span>{rows[0]?.label}</span>
        <span>{rows.at(-1)?.label}</span>
      </div>
      <DataTable rows={rows.filter((r) => r.value > 0)} unit={unit} />
    </section>
  );
}
