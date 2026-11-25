"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/admin", label: "Ringkasan" },
  { href: "/admin/statistik", label: "Statistik" },
  { href: "/admin/kategori", label: "Kategori" },
  { href: "/admin/pengguna", label: "Pengguna" },
  { href: "/admin/wilayah", label: "Wilayah" },
  { href: "/petugas", label: "Antrian laporan" },
];

export function AdminNav() {
  const path = usePathname();
  return (
    <nav className="-mx-4 mb-8 flex gap-1 overflow-x-auto border-b border-black/5 px-4" aria-label="Menu admin">
      {ITEMS.map((i) => {
        const active = path === i.href;
        return (
          <Link
            key={i.href}
            href={i.href}
            aria-current={active ? "page" : undefined}
            className={`shrink-0 border-b-2 px-3 py-2.5 text-sm font-medium ${
              active ? "border-brand-600 text-brand-800" : "border-transparent text-neutral-600 hover:text-neutral-900"
            }`}
          >
            {i.label}
          </Link>
        );
      })}
    </nav>
  );
}
