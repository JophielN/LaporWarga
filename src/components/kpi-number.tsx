import { NumberTicker } from "@/components/affectui/number-ticker";

/** Angka KPI yang berhitung naik saat halaman dibuka. null tampil sebagai "–". */
export function Num({ value, percent, decimals = 0 }: { value: number | null; percent?: boolean; decimals?: number }) {
  return (
    <NumberTicker
      value={value ?? NaN}
      locale="id-ID"
      format={percent ? { style: "percent", maximumFractionDigits: 0 } : { maximumFractionDigits: decimals }}
    />
  );
}

/** Durasi seperti formatDuration ("12 menit", "3,5 jam", "2 hari"), dengan angkanya ikut berhitung. */
export function Duration({ hours }: { hours: number | null }) {
  if (hours === null) return <>-</>;
  if (hours < 1) return <><Num value={Math.max(1, Math.round(hours * 60))} /> menit</>;
  if (hours < 48) return <><Num value={hours} decimals={1} /> jam</>;
  return <><Num value={hours / 24} decimals={1} /> hari</>;
}
