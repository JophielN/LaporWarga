import { ImageResponse } from "next/og";

/** Ikon aplikasi (toa di kotak hijau) sebagai PNG. `padding` > 0 untuk ikon maskable. */
export function brandIcon(size: number, { padding = 0, rounded = true } = {}) {
  const inner = size - padding * 2;
  return new ImageResponse(
    (
      <div style={{ width: size, height: size, display: "flex", alignItems: "center", justifyContent: "center", background: padding ? "#12805e" : "transparent" }}>
        <div
          style={{
            width: inner,
            height: inner,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "#12805e",
            borderRadius: rounded && !padding ? inner * 0.22 : 0,
          }}
        >
          <svg width={inner * 0.62} height={inner * 0.62} viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1Z" />
            <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" />
          </svg>
        </div>
      </div>
    ),
    { width: size, height: size },
  );
}
