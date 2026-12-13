import { getCurrentUser } from "@/lib/dal";
import { findKelurahan, inIndonesia, reverseGeocode } from "@/lib/geocode";

// Alamat dan kelurahan untuk titik di peta, ditampilkan di form laporan.
// Pencarian dan batas pemakaian Nominatim ada di src/lib/geocode.ts.

export async function GET(req: Request) {
  // Hanya untuk pengguna yang login, supaya endpoint ini tidak jadi proxy terbuka.
  if (!(await getCurrentUser())) return Response.json({ error: "Masuk dulu" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const lat = Number(searchParams.get("lat"));
  const lng = Number(searchParams.get("lng"));
  if (!inIndonesia(lat, lng)) return Response.json({ error: "Koordinat di luar Indonesia" }, { status: 400 });

  try {
    const geo = await reverseGeocode(lat, lng);
    // Tampilkan nama yang sudah terdaftar bila ada, supaya ejaannya sama dengan daftar wilayah.
    const known = geo.kelurahan ? await findKelurahan(geo.kelurahan, geo.kecamatan) : null;
    return Response.json({
      address: geo.address,
      kelurahan: known?.name ?? geo.kelurahan,
      kecamatan: known?.parent?.name ?? geo.kecamatan,
    });
  } catch (e) {
    console.error("[geocode] gagal:", (e as Error).message);
    return Response.json({ error: "Layanan alamat tidak bisa dihubungi" }, { status: 502 });
  }
}
