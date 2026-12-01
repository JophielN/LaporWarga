"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type Item = { href: string; label: string; match: (p: string) => boolean; cta?: boolean; badge?: number };

/** Menu bawah untuk layar HP (disembunyikan mulai ukuran md). */
export function BottomNav({ role, home, unread }: { role: string | null; home: string | null; unread: number }) {
  const path = usePathname();
  const isWarga = !role || role === "warga";

  const items: Item[] = [
    { href: "/", label: "Beranda", match: (p) => p === "/" },
    { href: "/laporan", label: "Laporan", match: (p) => p === "/laporan" || (p.startsWith("/laporan/") && isWarga) },
  ];
  if (isWarga) items.push({ href: "/lapor", label: "+ Lapor", match: (p) => p === "/lapor", cta: true });
  else if (home) items.push({ href: home, label: role === "admin" ? "Admin" : "Antrean", match: (p) => p.startsWith(home) });
  if (role) {
    items.push({ href: "/notifikasi", label: "Kabar", match: (p) => p.startsWith("/notifikasi"), badge: unread });
    if (role === "warga") items.push({ href: "/laporan-saya", label: "Saya", match: (p) => p.startsWith("/laporan-saya") });
    else if (role === "admin") items.push({ href: "/petugas", label: "Antrean", match: (p) => p.startsWith("/petugas") });
  } else {
    items.push({ href: "/daftar", label: "Daftar", match: (p) => p === "/daftar" || p === "/masuk" });
  }

  return (
    <nav
      aria-label="Menu bawah"
      className="fixed inset-x-0 bottom-0 z-30 border-t-2 border-ink bg-canvas pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul className="mx-auto flex max-w-md items-stretch justify-between px-2">
        {items.map((it) => {
          const active = it.match(path);
          return (
            <li key={it.href + it.label} className="flex flex-1 justify-center">
              <Link
                href={it.href}
                aria-current={active ? "page" : undefined}
                className={`relative flex min-h-14 items-center justify-center font-display text-[15px] uppercase tracking-[0.08em] ${
                  it.cta
                    ? "my-2 border-[1.5px] border-ink bg-accent-400 px-3 font-bold text-ink"
                    : active
                      ? "font-bold text-ink after:absolute after:inset-x-1 after:top-0 after:h-1 after:bg-ink"
                      : "font-medium text-ink-subtle"
                }`}
              >
                {it.label}
                {!!it.badge && it.badge > 0 && (
                  <span className="ml-1 border border-ink bg-accent-400 px-1 text-[11px] font-bold leading-4 text-ink">
                    {it.badge > 99 ? "99+" : it.badge}
                    <span className="sr-only"> belum dibaca</span>
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
