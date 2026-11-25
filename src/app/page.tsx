import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/dal";
import { homeForRole } from "@/lib/session";

export default async function Home() {
  const [user, categories, total, done] = await Promise.all([
    getCurrentUser(),
    prisma.category.findMany({ where: { isActive: true }, orderBy: { id: "asc" } }),
    prisma.report.count({ where: { isPublic: true } }),
    prisma.report.count({ where: { isPublic: true, status: { code: "SELESAI" } } }),
  ]);

  const cta = !user ? "/lapor" : user.role === "warga" ? "/lapor" : homeForRole(user.role);

  return (
    <main>
      <section className="relative overflow-hidden bg-brand-900 text-white">
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{ backgroundImage: "radial-gradient(circle at 1px 1px, white 1px, transparent 0)", backgroundSize: "22px 22px" }}
          aria-hidden
        />
        <div className="relative mx-auto grid max-w-6xl gap-10 px-4 py-16 md:grid-cols-[1.3fr_1fr] md:py-24">
          <div>
            <p className="inline-flex rounded-full bg-white/10 px-3 py-1 text-sm font-medium text-brand-100 ring-1 ring-white/15">
              Kecamatan Sukamaju · data contoh
            </p>
            <h1 className="mt-5 text-4xl font-extrabold leading-[1.1] tracking-tight sm:text-5xl">
              Lihat masalah di lingkunganmu?{" "}
              <span className="text-accent-400">Laporkan, lalu pantau sampai selesai.</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg text-brand-100">
              Jalan rusak, sampah menumpuk, lampu mati, banjir. Kirim laporan lengkap dengan foto dan lokasi, dan dapatkan nomor tiket untuk melacak penanganannya.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href={cta} className="rounded-xl bg-accent-400 px-5 py-3 font-bold text-brand-900 shadow-lg shadow-black/10 hover:bg-accent-500">
                {user && user.role !== "warga" ? "Buka dashboard" : "Mulai melapor"}
              </Link>
              <Link href="/laporan" className="rounded-xl px-5 py-3 font-semibold text-white ring-1 ring-white/30 hover:bg-white/10">
                Lihat laporan warga
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 self-center">
            <div className="rounded-2xl bg-white/10 p-5 ring-1 ring-white/15">
              <p className="text-4xl font-extrabold">{total}</p>
              <p className="mt-1 text-sm text-brand-100">laporan publik</p>
            </div>
            <div className="rounded-2xl bg-white/10 p-5 ring-1 ring-white/15">
              <p className="text-4xl font-extrabold text-accent-400">{done}</p>
              <p className="mt-1 text-sm text-brand-100">sudah selesai</p>
            </div>
            <div className="col-span-2 rounded-2xl bg-white p-5 text-neutral-800">
              <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">Alur laporan</p>
              <ol className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-2 text-sm font-semibold">
                {["Diterima", "Diverifikasi", "Diproses", "Selesai"].map((s, i, arr) => (
                  <li key={s} className="flex items-center gap-2">
                    <span className={`rounded-full px-2.5 py-1 ${i === arr.length - 1 ? "bg-brand-600 text-white" : "bg-neutral-100"}`}>{s}</span>
                    {i < arr.length - 1 && <span className="text-neutral-400" aria-hidden>→</span>}
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <h2 className="text-2xl font-bold text-neutral-900">Melapor dalam 3 langkah</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {[
            ["1", "Ambil foto & tandai lokasi", "Pilih kategori, unggah foto, dan tentukan titik kejadian di peta."],
            ["2", "Dapat nomor tiket", "Contoh: LW-2026-00123. Simpan untuk melacak laporanmu."],
            ["3", "Pantau sampai selesai", "Petugas memperbarui status dan mengunggah foto bukti penyelesaian."],
          ].map(([n, t, d]) => (
            <div key={n} className="rounded-2xl border border-black/5 bg-white p-6 shadow-sm">
              <span className="grid size-9 place-items-center rounded-xl bg-brand-100 font-bold text-brand-700">{n}</span>
              <h3 className="mt-4 font-semibold text-neutral-900">{t}</h3>
              <p className="mt-1 text-sm text-neutral-600">{d}</p>
            </div>
          ))}
        </div>

        <h2 className="mt-16 text-2xl font-bold text-neutral-900">Kategori laporan</h2>
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {categories.map((c) => (
            <div key={c.id} className="rounded-2xl border border-black/5 bg-white p-5 shadow-sm">
              <span className="text-2xl" aria-hidden>{c.icon}</span>
              <h3 className="mt-2 font-semibold text-neutral-900">{c.name}</h3>
              <p className="mt-1 text-sm text-neutral-600">{c.description}</p>
              <p className="mt-3 text-xs font-medium text-brand-700">Target respons {c.slaHours} jam</p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
