"use client";

import dynamic from "next/dynamic";

// Leaflet butuh `window`, jadi peta hanya dirender di browser.
function MapSkeleton() {
  return <div className="grid h-full w-full place-items-center bg-neutral-100 text-sm text-neutral-500">Memuat peta…</div>;
}

export const LocationPickerMap = dynamic(() => import("./leaflet-maps").then((m) => m.LocationPickerMap), {
  ssr: false,
  loading: MapSkeleton,
});

export const ReportsMap = dynamic(() => import("./leaflet-maps").then((m) => m.ReportsMap), {
  ssr: false,
  loading: MapSkeleton,
});
