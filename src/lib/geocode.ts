import "server-only";
import { prisma } from "@/lib/prisma";

// Ubah koordinat jadi alamat dan wilayah (reverse geocoding) lewat OpenStreetMap Nominatim.
// Lewat server kita supaya IP warga tidak dikirim ke pihak ketiga, dan supaya
// batas pemakaian Nominatim (maks. 1 permintaan/detik) bisa dijaga di satu tempat.

type NominatimAddress = Partial<
  Record<
    | "road"
    | "house_number"
    | "neighbourhood"
    | "hamlet"
    | "quarter"
    | "suburb"
    | "village"
    | "city_district"
    | "district"
    | "municipality"
    | "town"
    | "city",
    string
  >
>;

export type GeocodeResult = {
  /** Alamat singkat untuk kolom patokan. */
  address: string;
  /** Nama kelurahan/desa yang siap disimpan, mis. "Kelurahan Bunulrejo". */
  kelurahan: string | null;
  /** Nama kecamatan yang siap disimpan, mis. "Kecamatan Blimbing". */
  kecamatan: string | null;
};

const cache = new Map<string, GeocodeResult>();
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
  const parts = [road, a.neighbourhood ?? a.hamlet, a.village ?? a.suburb ?? a.quarter, a.city_district ?? a.district];
  return [...new Set(parts.filter(Boolean))].join(", ").slice(0, 200);
}

/** "Kelurahan Mekarsari" / "Desa Mekarsari" / "Kec. Blimbing" / "Mekarsari" -> "mekarsari" */
export function normalizeAreaName(name: string) {
  return name
    .toLowerCase()
    .replace(/^(kelurahan|kel\.?|desa|ds\.?|kecamatan|kec\.?)\s+/, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Beri awalan "Kelurahan"/"Desa"/"Kecamatan" bila nama dari peta belum memilikinya. */
function withPrefix(name: string, prefix: string) {
  const clean = name.replace(/\s+/g, " ").trim();
  return /^(kelurahan|desa|kecamatan)\s/i.test(clean) ? clean : `${prefix} ${clean}`;
}

function pickAreas(a: NominatimAddress) {
  // Di OSM Indonesia, kelurahan kota biasanya "suburb"/"quarter", desa biasanya "village";
  // kecamatan biasanya "city_district" atau "district".
  const kelurahan = a.village
    ? withPrefix(a.village, "Desa")
    : a.suburb
      ? withPrefix(a.suburb, "Kelurahan")
      : a.quarter
        ? withPrefix(a.quarter, "Kelurahan")
        : null;
  const kecName = a.city_district ?? a.district ?? a.municipality;
  return { kelurahan, kecamatan: kecName ? withPrefix(kecName, "Kecamatan") : null };
}

/** Koordinat di dalam kotak batas Indonesia? */
export function inIndonesia(lat: number, lng: number) {
  return Number.isFinite(lat) && Number.isFinite(lng) && lat >= -11 && lat <= 6.5 && lng >= 94 && lng <= 141.5;
}

/** Cari alamat, kelurahan, dan kecamatan dari koordinat. Melempar error bila layanan tidak bisa dihubungi. */
export async function reverseGeocode(lat: number, lng: number): Promise<GeocodeResult> {
  // ~10 m presisi cukup untuk alamat, dan membuat cache lebih sering kena.
  const key = `${lat.toFixed(4)},${lng.toFixed(4)}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&zoom=18&lat=${lat.toFixed(5)}&lon=${lng.toFixed(5)}`;
  const res = await fetchWithRetry(url);
  if (!res.ok) throw new Error(`Nominatim HTTP ${res.status}`);
  const data = (await res.json()) as { address?: NominatimAddress };
  const a = data.address ?? {};
  const result: GeocodeResult = { address: shortAddress(a), ...pickAreas(a) };
  if (cache.size > 2000) cache.clear();
  cache.set(key, result);
  return result;
}

/** Kelurahan terdaftar yang namanya cocok; bila ada beberapa, pilih yang kecamatannya juga cocok. */
export async function findKelurahan(kelurahan: string, kecamatan: string | null) {
  const wanted = normalizeAreaName(kelurahan);
  const all = await prisma.area.findMany({
    where: { type: "KELURAHAN" },
    select: { id: true, name: true, parent: { select: { name: true } } },
  });
  const matches = all.filter((a) => normalizeAreaName(a.name) === wanted);
  if (matches.length <= 1 || !kecamatan) return matches[0] ?? null;
  const kec = normalizeAreaName(kecamatan);
  return matches.find((a) => a.parent && normalizeAreaName(a.parent.name) === kec) ?? matches[0];
}

/**
 * Kelurahan untuk titik di peta. Bila belum terdaftar, kelurahan (dan kecamatannya)
 * ditambahkan otomatis, jadi admin tidak perlu menambah wilayah satu per satu.
 */
export async function resolveAreaFromLocation(lat: number, lng: number) {
  const geo = await reverseGeocode(lat, lng);
  if (!geo.kelurahan) return null;

  const existing = await findKelurahan(geo.kelurahan, geo.kecamatan);
  if (existing) return { id: existing.id, name: existing.name };

  let parentId: number | null = null;
  if (geo.kecamatan) {
    const kec = normalizeAreaName(geo.kecamatan);
    const kecamatans = await prisma.area.findMany({ where: { type: "KECAMATAN" }, select: { id: true, name: true } });
    const found = kecamatans.find((k) => normalizeAreaName(k.name) === kec);
    parentId = found
      ? found.id
      : (await prisma.area.create({ data: { name: geo.kecamatan, type: "KECAMATAN" }, select: { id: true } })).id;
  }

  const created = await prisma.area.create({
    data: { name: geo.kelurahan, type: "KELURAHAN", parentId },
    select: { id: true, name: true },
  });
  return created;
}
