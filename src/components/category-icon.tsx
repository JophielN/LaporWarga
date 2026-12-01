// Ikon garis untuk tiap kategori (pengganti emoji yang tampil berbeda di tiap HP).
const PATHS: Record<string, string[]> = {
  infrastruktur: ["M9.3 3h5.4L19 21H5z", "M7.5 12h9", "M6 16.5h12", "M3 21h18"],
  kebersihan: ["M3 6h18", "M8 6V4h8v2", "M5 6l1.2 15h11.6L19 6", "M10 11v6", "M14 11v6"],
  keamanan: ["M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z", "M9 12l2 2 4-4"],
  bencana: ["M2 7c2 0 2-1.5 4-1.5S8 7 10 7s2-1.5 4-1.5S16 7 18 7s2-1.5 4-1.5", "M2 12c2 0 2-1.5 4-1.5s2 1.5 4 1.5 2-1.5 4-1.5 2 1.5 4 1.5 2-1.5 4-1.5", "M2 17c2 0 2-1.5 4-1.5s2 1.5 4 1.5 2-1.5 4-1.5 2 1.5 4 1.5 2-1.5 4-1.5"],
  "fasilitas-umum": ["M3 21h18", "M5 21V10l7-5 7 5v11", "M9 21v-6h6v6", "M9 11h.01M15 11h.01"],
  lainnya: ["M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z", "M12 9.5h.01"],
};

export function CategoryIcon({ slug, className = "size-6" }: { slug: string; className?: string }) {
  const paths = PATHS[slug] ?? PATHS.lainnya;
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {paths.map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}
