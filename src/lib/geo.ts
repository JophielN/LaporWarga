// Pusat peta default: wilayah contoh (Kecamatan Sukamaju di data seed).
export const DEFAULT_CENTER = { lat: -6.9147, lng: 107.6098 };
export const DEFAULT_ZOOM = 15;

export type LatLng = { lat: number; lng: number };

export type MapPoint = {
  ticketCode: string;
  title: string;
  lat: number;
  lng: number;
  statusCode: string;
  statusName: string;
  categoryName: string;
};

export const STATUS_COLOR: Record<string, string> = {
  DITERIMA: "#0284c7",
  DIVERIFIKASI: "#7c3aed",
  DIPROSES: "#d97706",
  SELESAI: "#12805e",
  DITOLAK: "#dc2626",
};
