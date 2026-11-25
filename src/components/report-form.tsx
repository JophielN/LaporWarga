"use client";

import { useActionState, useEffect, useRef, useState, startTransition } from "react";
import { createReport } from "@/app/actions/reports";
import { LocationPickerMap } from "@/components/map";
import type { LatLng } from "@/lib/geo";
import { compressImage } from "@/lib/image-client";

type Category = { id: number; name: string; icon: string | null; description: string | null };
type Area = { id: number; name: string };
type Photo = { file: File; url: string };

/** "Kelurahan Mekarsari" / "Desa Mekarsari" / "Mekarsari" -> "mekarsari" */
function normalizeArea(name: string) {
  return name
    .toLowerCase()
    .replace(/^(kelurahan|kel.|desa|ds.)s+/, "")
    .replace(/s+/g, " ")
    .trim();
}

const MAX_PHOTOS = 3;
function FieldError({ msg }: { msg?: string }) {
  return msg ? <p className="mt-1.5 text-sm text-red-600">{msg}</p> : null;
}

function Section({ step, title, children }: { step: number; title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-black/5 bg-white p-5 shadow-sm sm:p-6">
      <h2 className="mb-4 flex items-center gap-3 font-semibold text-neutral-900">
        <span className="grid size-7 place-items-center rounded-lg bg-brand-100 text-sm font-bold text-brand-700">{step}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

const inputCls =
  "block w-full rounded-xl border border-neutral-300 bg-white px-3.5 py-2.5 text-[15px] outline-none transition placeholder:text-neutral-400 focus:border-brand-500 focus:ring-4 focus:ring-brand-100";

export function ReportForm({ categories, areas }: { categories: Category[]; areas: Area[] }) {
  const [state, formAction, pending] = useActionState(createReport, undefined);

  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [areaId, setAreaId] = useState("");
  const [address, setAddress] = useState("");
  const [location, setLocation] = useState<LatLng | null>(null);
  const [flyTo, setFlyTo] = useState<LatLng | null>(null);
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [gpsMsg, setGpsMsg] = useState<string | null>(null);
  // Alamat & kelurahan diisi otomatis dari peta sampai warga mengubahnya sendiri.
  const [addressTouched, setAddressTouched] = useState(false);
  const [areaTouched, setAreaTouched] = useState(false);
  const [geoBusy, setGeoBusy] = useState(false);
  const [geoNote, setGeoNote] = useState<string | null>(null);
  const [geoFailed, setGeoFailed] = useState(false);
  const [geoRetry, setGeoRetry] = useState(0);
  const locationRef = useRef(location);
  useEffect(() => {
    locationRef.current = location;
  }, [location]);
  const [clientErrors, setClientErrors] = useState<Record<string, string>>({});
  const fileInput = useRef<HTMLInputElement>(null);

  // Bersihkan object URL preview saat komponen dilepas.
  const photosRef = useRef(photos);
  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);
  useEffect(() => () => photosRef.current.forEach((p) => URL.revokeObjectURL(p.url)), []);

  const err = (k: string) => clientErrors[k] ?? state?.errors?.[k]?.[0];

  async function addPhotos(list: FileList | null) {
    if (!list?.length) return;
    setPhotoBusy(true);
    const next: Photo[] = [];
    let failed = false;
    for (const f of Array.from(list).slice(0, MAX_PHOTOS - photos.length)) {
      try {
        const file = await compressImage(f);
        next.push({ file, url: URL.createObjectURL(file) });
      } catch {
        failed = true;
      }
    }
    setPhotos((p) => [...p, ...next]);
    setClientErrors((prev) => {
      const next = { ...prev };
      delete next.photos;
      if (failed) next.photos = "Sebagian foto tidak bisa dibaca. Gunakan JPG atau PNG.";
      return next;
    });
    setPhotoBusy(false);
    if (fileInput.current) fileInput.current.value = "";
  }

  function removePhoto(i: number) {
    setPhotos((p) => {
      URL.revokeObjectURL(p[i].url);
      return p.filter((_, j) => j !== i);
    });
  }

  /** Ambil lokasi dari GPS. `auto` = dipanggil saat form dibuka (tidak menimpa pin yang sudah ditaruh). */
  function locate(auto: boolean) {
    if (!("geolocation" in navigator)) {
      setGpsMsg("Browser tidak mendukung GPS. Ketuk peta untuk menandai lokasi.");
      return;
    }
    if (!window.isSecureContext) {
      setGpsMsg("Lokasi otomatis hanya bisa di alamat HTTPS. Ketuk peta untuk menandai lokasi.");
      return;
    }
    setGpsMsg("Mencari lokasimu…");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (auto && locationRef.current) {
          setGpsMsg(null); // warga sudah menaruh pin sendiri sebelum GPS menjawab
          return;
        }
        const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setLocation(p);
        setFlyTo(p);
        const acc = Math.round(pos.coords.accuracy);
        setGpsMsg(
          acc > 150
            ? `Lokasi kira-kira ditemukan (akurasi ±${acc} m). Geser pin ke titik kejadian yang tepat.`
            : `Lokasimu ditemukan (akurasi ±${acc} m). Geser pin bila kejadian ada di titik lain.`,
        );
      },
      (e) =>
        setGpsMsg(
          e.code === e.PERMISSION_DENIED
            ? "Izin lokasi ditolak. Ketuk peta untuk menandai lokasi, atau izinkan lokasi di pengaturan browser."
            : "Lokasi belum bisa didapat. Ketuk peta untuk menandai lokasi.",
        ),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    );
  }

  // Minta lokasi otomatis begitu form dibuka.
  useEffect(() => {
    const t = setTimeout(() => locate(true), 0);
    return () => clearTimeout(t);
  }, []);

  // Setiap pin berubah: cari alamat & kelurahan dari koordinat (ditunda sebentar saat pin digeser).
  useEffect(() => {
    if (!location) return;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      setGeoBusy(true);
      setGeoFailed(false);
      try {
        const url = `/api/geocode/reverse?lat=${location.lat.toFixed(6)}&lng=${location.lng.toFixed(6)}`;
        let res = await fetch(url, { signal: ctrl.signal });
        if (!res.ok && res.status !== 400 && res.status !== 401) {
          await new Promise((r) => setTimeout(r, 1500));
          res = await fetch(url, { signal: ctrl.signal });
        }
        if (!res.ok) throw new Error();
        const data = (await res.json()) as { address: string; areaCandidates: string[] };
        if (!addressTouched && data.address) setAddress(data.address);
        const wanted = data.areaCandidates.map(normalizeArea);
        const match = areas.find((a) => wanted.includes(normalizeArea(a.name)));
        if (!areaTouched) setAreaId(match ? String(match.id) : "");
        setGeoNote(
          match
            ? `Alamat dan kelurahan diisi otomatis dari peta.`
            : `Alamat diisi otomatis dari peta. Kelurahannya tidak ada di daftar, pilih yang paling dekat.`,
        );
      } catch {
        if (!ctrl.signal.aborted) {
          setGeoFailed(true);
          setGeoNote("Alamat belum bisa dicari otomatis. Isi patokan secara manual, atau");
        }
      } finally {
        if (!ctrl.signal.aborted) setGeoBusy(false);
      }
    }, 600);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [location, addressTouched, areaTouched, areas, geoRetry]);

  function validate() {
    const e: Record<string, string> = {};
    if (!categoryId) e.categoryId = "Pilih kategori";
    if (title.trim().length < 5) e.title = "Judul minimal 5 karakter";
    if (description.trim().length < 20) e.description = "Ceritakan kejadiannya minimal 20 karakter";
    if (!areaId) e.areaId = "Pilih kelurahan";
    if (!location) e.latitude = "Tandai lokasi kejadian di peta";
    if (photos.length === 0) e.photos = "Lampirkan minimal 1 foto sebagai bukti";
    return e;
  }

  function onSubmit(ev: React.FormEvent) {
    ev.preventDefault();
    const e = validate();
    setClientErrors(e);
    if (Object.keys(e).length > 0) {
      document.querySelector("[data-error='true']")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    const fd = new FormData();
    fd.set("categoryId", String(categoryId));
    fd.set("title", title);
    fd.set("description", description);
    fd.set("areaId", areaId);
    fd.set("address", address);
    fd.set("latitude", String(location!.lat));
    fd.set("longitude", String(location!.lng));
    if (isAnonymous) fd.set("isAnonymous", "on");
    photos.forEach((p) => fd.append("photos", p.file));
    startTransition(() => formAction(fd));
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {state?.message && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {state.message}
        </p>
      )}

      <Section step={1} title="Apa yang terjadi?">
        <div data-error={!!err("categoryId")} className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3" role="radiogroup" aria-label="Kategori">
          {categories.map((c) => {
            const active = categoryId === c.id;
            return (
              <button
                type="button"
                key={c.id}
                role="radio"
                aria-checked={active}
                onClick={() => setCategoryId(c.id)}
                className={`flex items-start gap-3 rounded-xl border p-3 text-left transition ${
                  active ? "border-brand-500 bg-brand-50 ring-2 ring-brand-200" : "border-neutral-200 hover:border-neutral-300 hover:bg-neutral-50"
                }`}
              >
                <span className="text-xl" aria-hidden>{c.icon}</span>
                <span>
                  <span className="block text-sm font-semibold text-neutral-900">{c.name}</span>
                  <span className="block text-xs text-neutral-500">{c.description}</span>
                </span>
              </button>
            );
          })}
        </div>
        <FieldError msg={err("categoryId")} />

        <div className="mt-5 space-y-4">
          <div data-error={!!err("title")}>
            <label htmlFor="title" className="mb-1.5 block text-sm font-medium text-neutral-800">Judul singkat</label>
            <input id="title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder="Contoh: Jalan berlubang depan SD Negeri 2" className={inputCls} />
            <FieldError msg={err("title")} />
          </div>
          <div data-error={!!err("description")}>
            <label htmlFor="description" className="mb-1.5 block text-sm font-medium text-neutral-800">Ceritakan kejadiannya</label>
            <textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={5}
              maxLength={2000}
              placeholder="Sejak kapan, seberapa parah, dan dampaknya bagi warga."
              className={inputCls}
            />
            <div className="mt-1 flex justify-between text-xs text-neutral-500">
              <FieldError msg={err("description")} />
              <span className="ml-auto">{description.length}/2000</span>
            </div>
          </div>
        </div>
      </Section>

      <Section step={2} title="Foto bukti">
        <div data-error={!!err("photos")} className="grid grid-cols-3 gap-3">
          {photos.map((p, i) => (
            <div key={p.url} className="group relative aspect-square overflow-hidden rounded-xl bg-neutral-100">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.url} alt={`Foto ${i + 1}`} className="size-full object-cover" />
              <button
                type="button"
                onClick={() => removePhoto(i)}
                className="absolute right-1.5 top-1.5 grid size-7 place-items-center rounded-full bg-black/60 text-white hover:bg-black/80"
                aria-label={`Hapus foto ${i + 1}`}
              >
                ×
              </button>
            </div>
          ))}
          {photos.length < MAX_PHOTOS && (
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              disabled={photoBusy}
              className="flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-neutral-300 text-neutral-500 transition hover:border-brand-500 hover:text-brand-700 disabled:opacity-60"
            >
              <svg viewBox="0 0 24 24" className="size-7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
                <circle cx="12" cy="13" r="3.5" />
              </svg>
              <span className="text-xs font-medium">{photoBusy ? "Memproses…" : "Tambah foto"}</span>
            </button>
          )}
        </div>
        <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" multiple capture="environment" className="hidden" onChange={(e) => addPhotos(e.target.files)} />
        <p className="mt-2 text-xs text-neutral-500">1–3 foto. Foto otomatis diperkecil sebelum diunggah.</p>
        <FieldError msg={err("photos")} />
      </Section>

      <Section step={3} title="Di mana lokasinya?">
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <button type="button" onClick={() => locate(false)} className="inline-flex items-center gap-2 rounded-xl border border-neutral-300 px-3.5 py-2 text-sm font-semibold text-neutral-800 hover:bg-neutral-50">
            <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <circle cx="12" cy="12" r="3" />
              <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
            </svg>
            Gunakan lokasi saya
          </button>
          <span className="text-sm text-neutral-500">atau ketuk peta untuk menaruh pin</span>
        </div>
        {gpsMsg && <p className="mb-3 text-sm text-neutral-600">{gpsMsg}</p>}
        <div data-error={!!err("latitude")} className={`h-72 overflow-hidden rounded-xl border sm:h-80 ${err("latitude") ? "border-red-400" : "border-neutral-200"}`}>
          <LocationPickerMap value={location} onChange={setLocation} flyTo={flyTo} />
        </div>
        {location && (
          <p className="mt-2 font-mono text-xs text-neutral-500">
            {location.lat.toFixed(6)}, {location.lng.toFixed(6)}
          </p>
        )}
        <FieldError msg={err("latitude") ?? err("longitude")} />

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div data-error={!!err("areaId")}>
            <label htmlFor="areaId" className="mb-1.5 block text-sm font-medium text-neutral-800">Kelurahan</label>
            <select id="areaId" value={areaId} onChange={(e) => { setAreaId(e.target.value); setAreaTouched(true); }} className={inputCls}>
              <option value="">Pilih kelurahan…</option>
              {areas.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
            <FieldError msg={err("areaId")} />
          </div>
          <div>
            <label htmlFor="address" className="mb-1.5 block text-sm font-medium text-neutral-800">Patokan / alamat (opsional)</label>
            <input id="address" value={address} onChange={(e) => { setAddress(e.target.value); setAddressTouched(true); }} maxLength={200} placeholder="Jl. Melati, depan warung Bu Ani" className={inputCls} />
            <FieldError msg={err("address")} />
          </div>
        </div>
        {(geoBusy || geoNote) && (
          <p className="mt-2 flex items-center gap-1.5 text-xs text-neutral-500" role="status">
            <svg viewBox="0 0 24 24" className="size-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <path d="M12 21s-7-6.2-7-11a7 7 0 1 1 14 0c0 4.8-7 11-7 11Z" />
              <circle cx="12" cy="10" r="2.5" />
            </svg>
            {geoBusy ? "Mencari alamat dari titik peta…" : geoNote}
            {!geoBusy && geoFailed && (
              <button type="button" onClick={() => setGeoRetry((n) => n + 1)} className="font-semibold text-brand-700 hover:underline">
                coba lagi
              </button>
            )}
          </p>
        )}
      </Section>

      <section className="rounded-2xl border border-black/5 bg-white p-5 shadow-sm sm:p-6">
        <label className="flex cursor-pointer items-start gap-3">
          <input type="checkbox" checked={isAnonymous} onChange={(e) => setIsAnonymous(e.target.checked)} className="mt-1 size-4 accent-brand-600" />
          <span>
            <span className="block font-semibold text-neutral-900">Sembunyikan namaku dari publik</span>
            <span className="block text-sm text-neutral-600">Namamu tetap tercatat untuk petugas, tapi publik hanya melihat &ldquo;Warga (anonim)&rdquo;.</span>
          </span>
        </label>
      </section>

      <div className="sticky bottom-0 -mx-4 border-t border-black/5 bg-[#f7f8f6]/95 px-4 py-4 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0">
        <button
          disabled={pending || photoBusy}
          className="w-full rounded-xl bg-brand-600 px-5 py-3.5 font-bold text-white shadow-sm transition hover:bg-brand-700 disabled:cursor-wait disabled:opacity-70"
        >
          {pending ? "Mengirim laporan…" : "Kirim laporan"}
        </button>
      </div>
    </form>
  );
}
