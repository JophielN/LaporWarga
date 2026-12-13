import type { CSSProperties, ReactNode } from "react";

export function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <main className="mx-auto grid max-w-6xl gap-10 px-4 py-10 md:grid-cols-2 md:py-16">
      <section className="aui-stagger hidden flex-col justify-center md:flex">
        <p className="text-sm font-semibold uppercase tracking-wider text-brand-600">LaporWarga</p>
        <h2 className="mt-3 text-4xl font-bold leading-tight text-brand-900">
          Satu laporan, dipantau sampai tuntas.
        </h2>
        <ul className="aui-stagger mt-8 space-y-4 text-neutral-700" style={{ "--aui-delay": "80ms" } as CSSProperties}>
          {[
            ["Nomor tiket untuk tiap laporan", "Lacak statusnya kapan saja."],
            ["Ditangani dinas yang tepat", "Laporan diteruskan sesuai kategori."],
            ["Identitasmu terlindungi", "Nomor HP dan email tidak pernah tampil ke publik."],
          ].map(([t, d]) => (
            <li key={t} className="flex gap-3">
              <span className="mt-1 grid size-5 shrink-0 place-items-center rounded-full bg-brand-100 text-brand-700" aria-hidden>
                <svg viewBox="0 0 20 20" className="size-3.5" fill="currentColor"><path d="M8 13.2 4.8 10l-1.1 1.1L8 15.4l8.3-8.3-1.1-1.1z" /></svg>
              </span>
              <span>
                <span className="font-semibold text-neutral-900">{t}.</span> {d}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="aui-rise mx-auto w-full max-w-md rounded-3xl border border-black/5 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-2xl font-bold text-neutral-900">{title}</h1>
        <p className="mb-6 mt-1 text-neutral-600">{subtitle}</p>
        {children}
      </section>
    </main>
  );
}
