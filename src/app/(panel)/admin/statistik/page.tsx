import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { requireUser } from "@/lib/dal";
import { formatDuration, getStats } from "@/lib/stats";
import { STATUS_COLOR } from "@/lib/geo";
import { BarList, DailyColumns, KpiTile } from "@/components/charts";
import { PageHeader } from "@/components/ui";
import { TextReveal } from "@/components/affectui/text-reveal";
import { Duration, Num } from "@/components/kpi-number";

export const metadata: Metadata = { title: "Statistik (admin)" };

export default async function AdminStatsPage() {
  await requireUser("admin");
  const s = await getStats();

  return (
    <main className="pb-10">
      <PageHeader title={<TextReveal as="span" text="Statistik" duration={500} />} subtitle="Seberapa cepat laporan warga ditangani, dan masalah apa yang paling sering muncul." />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <KpiTile index={0} label="Total laporan" value={<Num value={s.total} />} hint={`${s.rejected} ditolak`} />
        <KpiTile index={1} label="Selesai ditangani" value={<Num value={s.total ? s.done / s.total : null} percent />} hint={`${s.done} dari ${s.total} laporan`} />
        <KpiTile index={2} label="Rata-rata respons pertama" value={<Duration hours={s.avgFirstResponseHours} />} hint={`dari ${s.responded} laporan yang sudah direspons`} />
        <KpiTile index={3} label="Direspons dalam target" value={<Num value={s.slaRate} percent />} hint="sesuai target jam per kategori" />
        <KpiTile
          index={4}
          label="Kepuasan pelapor"
          value={s.avgRating === null ? "-" : <><Num value={s.avgRating} decimals={1} />/5</>}
          hint={`${s.ratingCount} penilaian, selesai rata-rata ${formatDuration(s.avgResolveHours)}`}
        />
      </div>

      <div className="aui-rise mb-6" style={{ "--i": 5 } as CSSProperties}>
        <DailyColumns title="Laporan masuk per hari (30 hari terakhir)" rows={s.daily} />
      </div>

      <div className="aui-rise grid gap-6 lg:grid-cols-3" style={{ "--i": 6 } as CSSProperties}>
        <BarList title="Per kategori" rows={s.byCategory} />
        <BarList title="Per kelurahan" rows={s.byArea} />
        <BarList title="Per status" rows={s.byStatus.map((r) => ({ label: r.label, value: r.value, color: STATUS_COLOR[r.code] }))} />
      </div>
    </main>
  );
}
