// Aturan alur status laporan (sesuai diagram di PRD). Dipakai di server dan client.

export type StatusCode = "DITERIMA" | "DIVERIFIKASI" | "DIPROSES" | "SELESAI" | "DITOLAK";

export const NEXT_STATUS: Record<StatusCode, StatusCode[]> = {
  DITERIMA: ["DIVERIFIKASI", "DITOLAK"],
  DIVERIFIKASI: ["DIPROSES", "DITOLAK"],
  DIPROSES: ["SELESAI"],
  SELESAI: [],
  DITOLAK: [],
};

export const STATUS_LABEL: Record<StatusCode, string> = {
  DITERIMA: "Diterima",
  DIVERIFIKASI: "Diverifikasi",
  DIPROSES: "Diproses",
  SELESAI: "Selesai",
  DITOLAK: "Ditolak",
};

/** Kalimat aksi di tombol, mis. "Tandai Diverifikasi". */
export const STATUS_ACTION: Record<StatusCode, string> = {
  DITERIMA: "Terima",
  DIVERIFIKASI: "Verifikasi laporan",
  DIPROSES: "Mulai proses",
  SELESAI: "Tandai selesai",
  DITOLAK: "Tolak laporan",
};

export function isStatusCode(v: string): v is StatusCode {
  return v in NEXT_STATUS;
}

export function canTransition(from: string, to: string) {
  return isStatusCode(from) && isStatusCode(to) && NEXT_STATUS[from].includes(to);
}

/** Status yang wajib memakai catatan / foto bukti. */
export const NOTE_REQUIRED: StatusCode[] = ["DITOLAK", "SELESAI"];
export const PROOF_REQUIRED: StatusCode[] = ["SELESAI"];

/** Laporan dianggap terlambat bila belum diverifikasi melewati target respons kategori. */
export function isOverdue(statusCode: string, createdAt: Date, slaHours: number, now = Date.now()) {
  return statusCode === "DITERIMA" && now - createdAt.getTime() > slaHours * 60 * 60 * 1000;
}

/** Target respons petugas paling lama yang boleh diatur untuk sebuah kategori: 2 minggu. */
export const MAX_SLA_HOURS = 14 * 24;
