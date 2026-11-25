import type { Metadata } from "next";
import { requireUser } from "@/lib/dal";
import { formatDuration, getStats } from "@/lib/stats";
import { STATUS_COLOR } from "@/lib/geo";
import { BarList, DailyColumns, KpiTile } from "@/components/charts";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Statistik · Admin" };

const pct = (x: number | null) => (x === null ? "-" : `${Math.round(x * 100)}%`);

export default async function AdminStatsPage() {
  await requireUser("admin");
  const s = await getStats();

  return (
    <main className="pb-10">
      <PageHeader title="Statistik" subtitle="Seberapa cepat laporan warga ditangani, dan masalah apa yang paling sering muncul." />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <KpiTile label="Total laporan" value={String(s.total)} hint={`${s.rejected} ditolak`} />
        <KpiTile label="Selesai ditangani" value={pct(s.total ? s.done / s.total : null)} hint={`${s.done} dari ${s.total} laporan`} />
        <KpiTile label="Rata-rata respons pertama" value={formatDuration(s.avgFirstResponseHours)} hint={`dari ${s.responded} laporan yang sudah direspons`} />
        <KpiTile label="Direspons dalam target" value={pct(s.slaRate)} hint="sesuai target jam per kategori" />
        <KpiTile
          label="Kepuasan pelapor"
          value={s.avgRating === null ? "-" : `${s.avgRating.toLocaleString("id-ID", { maximumFractionDigits: 1 })}/5`}
          hint={`${s.ratingCount} penilaian · selesai rata-rata ${formatDuration(s.avgResolveHours)}`}
        />
      </div>

      <div className="mb-6">
        <DailyColumns title="Laporan masuk per hari (30 hari terakhir)" rows={s.daily} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <BarList title="Per kategori" rows={s.byCategory} />
        <BarList title="Per kelurahan" rows={s.byArea} />
        <BarList title="Per status" rows={s.byStatus.map((r) => ({ label: r.label, value: r.value, color: STATUS_COLOR[r.code] }))} />
      </div>
    </main>
  );
}
