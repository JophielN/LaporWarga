import { getCurrentUser } from "@/lib/dal";

// Ubah koordinat jadi alamat (reverse geocoding) lewat OpenStreetMap Nominatim.
// Lewat server kita supaya IP warga tidak dikirim ke pihak ketiga, dan supaya
// batas pemakaian Nominatim (maks. 1 permintaan/detik) bisa dijaga di satu tempat.

type NominatimAddress = Partial<
  Record<"road" | "house_number" | "neighbourhood" | "hamlet" | "quarter" | "suburb" | "village" | "city_district" | "town" | "city", string>
>;

const cache = new Map<string, { address: string; areaCandidates: string[] }>();
let lastCall = 0;

async function politeFetch(url: string) {
  // Antrikan supaya jarak antar-permintaan minimal 1,1 detik.
  const wait = Math.max(0, lastCall + 1100 - Date.now());
  lastCall = Date.now() + wait;
  if (wait) await new Promise((r) => setTimeout(r, wait));
  return fetch(url, {
    headers: { "User-Agent": "LaporWarga/1.0 (aplikasi laporan warga)", "Accept-Language": "id" },
    signal: AbortSignal.timeout(10000),
  });
}

/** Nominatim kadang gagal sesaat; coba sekali lagi sebelum menyerah. */
async function fetchWithRetry(url: string) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await politeFetch(url);
      if (res.ok || attempt >= 2) return res;
      console.warn(`[geocode] Nominatim HTTP ${res.status}, mencoba lagi`);
    } catch (e) {
      if (attempt >= 2) throw e;
      console.warn("[geocode] Nominatim gagal dihubungi, mencoba lagi:", (e as Error).message);
    }
  }
}

function shortAddress(a: NominatimAddress) {
  const road = a.road ? (a.house_number ? `${a.road} No. ${a.house_number}` : a.road) : undefined;
  const parts = [road, a.neighbourhood ?? a.hamlet, a.village ?? a.suburb ?? a.quarter, a.city_district];
  return [...new Set(parts.filter(Boolean))].join(", ").slice(0, 200);
}

export async function GET(req: Request) {
  // Hanya untuk pengguna yang login, supaya endpoint ini tidak jadi proxy terbuka.
  if (!(await getCurrentUser())) return Response.json({ error: "Masuk dulu" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const lat = Number(searchParams.get("lat"));
  const lng = Number(searchParams.get("lng"));
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -11 || lat > 6.5 || lng < 94 || lng > 141.5) {
    return Response.json({ error: "Koordinat di luar Indonesia" }, { status: 400 });
  }

  // ~10 m presisi cukup untuk alamat, dan membuat cache lebih sering kena.
  const key = `${lat.toFixed(4)},${lng.toFixed(4)}`;
  const hit = cache.get(key);
  if (hit) return Response.json(hit);

  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&zoom=18&lat=${lat.toFixed(5)}&lon=${lng.toFixed(5)}`;
    const res = await fetchWithRetry(url);
    if (!res.ok) return Response.json({ error: "Layanan alamat sedang sibuk" }, { status: 502 });
    const data = (await res.json()) as { address?: NominatimAddress };
    const a = data.address ?? {};
    const result = {
      address: shortAddress(a),
      // Nama-nama wilayah yang mungkin cocok dengan daftar kelurahan di aplikasi.
      areaCandidates: [a.village, a.suburb, a.quarter, a.neighbourhood, a.city_district].filter((x): x is string => !!x),
    };
    if (cache.size > 2000) cache.clear();
    cache.set(key, result);
    return Response.json(result);
  } catch (e) {
    console.error("[geocode] gagal:", (e as Error).message);
    return Response.json({ error: "Layanan alamat tidak bisa dihubungi" }, { status: 502 });
  }
}
