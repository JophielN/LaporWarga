"use client";

// Komponen Leaflet asli. Jangan import file ini langsung dari halaman;
// pakai versi dari "@/components/map" yang dimuat tanpa SSR.
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import Link from "next/link";
import { useEffect } from "react";
import { MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from "react-leaflet";
import { DEFAULT_CENTER, DEFAULT_ZOOM, STATUS_COLOR, type LatLng, type MapPoint } from "@/lib/geo";

const TILE_URL = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

function pin(color: string) {
  return L.divIcon({
    className: "",
    html: `<span class="lw-pin" style="--pin:${color}"></span>`,
    iconSize: [28, 36],
    iconAnchor: [14, 34],
    popupAnchor: [0, -30],
  });
}

function ClickToPick({ onPick }: { onPick: (p: LatLng) => void }) {
  useMapEvents({ click: (e) => onPick({ lat: e.latlng.lat, lng: e.latlng.lng }) });
  return null;
}

function FlyTo({ to }: { to: LatLng | null }) {
  const map = useMap();
  useEffect(() => {
    if (to) map.flyTo([to.lat, to.lng], Math.max(map.getZoom(), 17), { duration: 0.6 });
  }, [to, map]);
  return null;
}

function FitPoints({ points }: { points: MapPoint[] }) {
  const map = useMap();
  useEffect(() => {
    if (points.length > 1) {
      map.fitBounds(L.latLngBounds(points.map((p) => [p.lat, p.lng])), { padding: [40, 40], maxZoom: 17 });
    }
  }, [points, map]);
  return null;
}

export function LocationPickerMap({
  value,
  onChange,
  flyTo,
}: {
  value: LatLng | null;
  onChange: (p: LatLng) => void;
  flyTo: LatLng | null;
}) {
  return (
    <MapContainer center={value ?? DEFAULT_CENTER} zoom={DEFAULT_ZOOM} className="h-full w-full" scrollWheelZoom>
      <TileLayer url={TILE_URL} attribution={ATTRIBUTION} />
      <ClickToPick onPick={onChange} />
      <FlyTo to={flyTo} />
      {value && (
        <Marker
          position={[value.lat, value.lng]}
          icon={pin("#ec9f12")}
          draggable
          eventHandlers={{
            dragend: (e) => {
              const ll = (e.target as L.Marker).getLatLng();
              onChange({ lat: ll.lat, lng: ll.lng });
            },
          }}
        />
      )}
    </MapContainer>
  );
}

export function ReportsMap({ points, zoom = DEFAULT_ZOOM }: { points: MapPoint[]; zoom?: number }) {
  const center = points.length > 0 ? { lat: points[0].lat, lng: points[0].lng } : DEFAULT_CENTER;
  return (
    <MapContainer center={center} zoom={zoom} className="h-full w-full" scrollWheelZoom={false}>
      <TileLayer url={TILE_URL} attribution={ATTRIBUTION} />
      <FitPoints points={points} />
      {points.map((p) => (
        <Marker key={p.ticketCode} position={[p.lat, p.lng]} icon={pin(STATUS_COLOR[p.statusCode] ?? "#525252")}>
          <Popup>
            <div className="min-w-44 space-y-1">
              <p className="font-mono text-[11px] text-neutral-500">{p.ticketCode}</p>
              <p className="text-sm font-semibold leading-snug text-neutral-900">{p.title}</p>
              <p className="text-xs text-neutral-600">
                {p.categoryName} · {p.statusName}
              </p>
              <Link href={`/laporan/${p.ticketCode}`} className="inline-block pt-1 text-xs font-semibold text-brand-700">
                Lihat detail →
              </Link>
            </div>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
