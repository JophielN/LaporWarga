"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type Icon = "home" | "list" | "bell" | "user" | "queue" | "admin" | "join";
type Item = { href: string; label: string; icon?: Icon; match: (p: string) => boolean; cta?: boolean; badge?: number };

const PATHS: Record<Icon, string[]> = {
  home: ["M3 10.5 12 3l9 7.5V21H3z", "M9.5 21v-6h5v6"],
  list: ["M8 6h13", "M8 12h13", "M8 18h13", "M3.5 6h.01", "M3.5 12h.01", "M3.5 18h.01"],
  bell: ["M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9", "M10.3 21a1.94 1.94 0 0 0 3.4 0"],
  user: ["M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z", "M4 21a8 8 0 0 1 16 0"],
  queue: ["M4 5h16v4H4z", "M4 11h16v4H4z", "M4 17h10"],
  admin: ["M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z"],
  join: ["M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4", "M10 17l5-5-5-5", "M15 12H3"],
};

function Glyph({ name }: { name: Icon }) {
  return (
    <svg viewBox="0 0 24 24" className="size-[22px]" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {PATHS[name].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}

/** Menu bawah melayang untuk layar HP (disembunyikan mulai ukuran md). */
export function BottomNav({ role, home, unread }: { role: string | null; home: string | null; unread: number }) {
  const path = usePathname();
  const isWarga = !role || role === "warga";

  const items: Item[] = [
    { href: "/", label: "Beranda", icon: "home", match: (p) => p === "/" },
    { href: "/laporan", label: "Laporan", icon: "list", match: (p) => p === "/laporan" || (p.startsWith("/laporan/") && isWarga) },
  ];
  if (isWarga) items.push({ href: "/lapor", label: "Buat laporan", match: (p) => p === "/lapor", cta: true });
  else if (home) items.push({ href: home, label: role === "admin" ? "Admin" : "Antrean", icon: role === "admin" ? "admin" : "queue", match: (p) => p.startsWith(home) });
  if (role) {
    items.push({ href: "/notifikasi", label: "Kabar", icon: "bell", match: (p) => p.startsWith("/notifikasi"), badge: unread });
    if (role === "warga") items.push({ href: "/laporan-saya", label: "Saya", icon: "user", match: (p) => p.startsWith("/laporan-saya") });
    else if (role === "admin") items.push({ href: "/petugas", label: "Antrean", icon: "queue", match: (p) => p.startsWith("/petugas") });
  } else {
    items.push({ href: "/masuk", label: "Masuk", icon: "join", match: (p) => p === "/masuk" || p === "/daftar" });
  }

  return (
    <nav aria-label="Menu bawah" className="fixed inset-x-3 bottom-3 z-30 pb-[env(safe-area-inset-bottom)] md:hidden">
      <ul className="glass-strong mx-auto flex max-w-md items-center justify-between rounded-3xl px-2 py-1.5">
        {items.map((it) => {
          const active = it.match(path);
          return (
            <li key={it.href + it.label} className="flex flex-1 justify-center">
              {it.cta ? (
                <Link
                  href={it.href}
                  aria-label={it.label}
                  className="grid h-11 w-14 place-items-center rounded-2xl bg-brand-600 text-2xl font-light leading-none text-white shadow-md shadow-brand-900/25"
                >
                  +
                </Link>
              ) : (
                <Link
                  href={it.href}
                  aria-current={active ? "page" : undefined}
                  className={`relative flex min-h-12 min-w-12 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 text-[11px] font-medium ${
                    active ? "text-ink" : "text-ink-subtle"
                  }`}
                >
                  {it.icon && <Glyph name={it.icon} />}
                  {it.label}
                  {!!it.badge && it.badge > 0 && (
                    <span className="absolute right-1 top-1 min-w-4 rounded-full bg-st-ditolak px-1 text-center text-[10px] font-bold leading-4 text-white">
                      {it.badge > 99 ? "99+" : it.badge}
                      <span className="sr-only"> belum dibaca</span>
                    </span>
                  )}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
