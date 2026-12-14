"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type CSSProperties, type ReactNode } from "react";

export type NavItem = { href: string; label: string; hint?: string; count?: number };
export type NavGroup = { title?: string; collapsible?: boolean; items: NavItem[] };

function isActive(path: string, href: string) {
  return href === "/admin" ? path === "/admin" : path === href || path.startsWith(href + "/");
}

/**
 * Buka-tutup yang meluncur halus: tinggi dianimasikan lewat grid-template-rows 0fr ↔ 1fr.
 * Accordion bergerak sama cepat saat buka dan tutup (250ms), karena terasa sebagai satu gerakan bolak-balik.
 */
function Collapse({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <div
      className="grid transition-[grid-template-rows,opacity] duration-[var(--duration-fast)] ease-[var(--ease-smooth-out)]"
      style={{ gridTemplateRows: open ? "1fr" : "0fr", opacity: open ? 1 : 0 }}
      inert={!open}
    >
      <div className="min-h-0 overflow-hidden">{children}</div>
    </div>
  );
}

function Group({ group, path, start }: { group: NavGroup; path: string; start: number }) {
  const hasActive = group.items.some((i) => isActive(path, i.href));
  const [open, setOpen] = useState(!group.collapsible || hasActive);
  const shown = open || hasActive;
  // Urutan animasi masuk: judul grup dulu, lalu menunya. Menu di grup yang tertutup tidak perlu ditunggu.
  const titleStyle = { "--i": start } as CSSProperties;
  const first = start + (group.title ? 1 : 0);
  const itemStyle = (n: number) => ({ "--i": shown ? first + n : start }) as CSSProperties;

  return (
    <div className="mb-4">
      {group.title &&
        (group.collapsible ? (
          <button
            type="button"
            onClick={() => setOpen(!shown)}
            aria-expanded={shown}
            className="aui-nav-item mb-1 flex w-full items-center gap-1.5 px-3 text-xs font-semibold uppercase tracking-wider text-white/50 transition-colors duration-[var(--duration-quick)] ease-out hover:text-white/80"
            style={titleStyle}
          >
            <span className={`inline-block transition-transform duration-[var(--duration-fast)] ease-[var(--ease-smooth-out)] ${shown ? "rotate-90" : ""}`} aria-hidden>›</span>
            {group.title}
          </button>
        ) : (
          <p className="aui-nav-item mb-1 px-3 text-xs font-semibold uppercase tracking-wider text-white/50" style={titleStyle}>
            {group.title}
          </p>
        ))}
      <Collapse open={shown}>
        <ul className="space-y-0.5">
          {group.items.map((i, n) => {
            const active = isActive(path, i.href);
            return (
              <li key={i.href} className="aui-nav-item" style={itemStyle(n)}>
                <Link
                  href={i.href}
                  aria-current={active ? "page" : undefined}
                  // Menu dipakai berkali-kali: cukup warna yang berganti cepat, tanpa geser atau mengecil.
                  className={`relative flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm transition-[background-color,color] duration-[var(--duration-quick)] ease-out ${
                    active ? "bg-white/12 font-semibold text-white" : "text-white/75 hover:bg-white/6 hover:text-white"
                  }`}
                >
                  {/* Garis penanda menu aktif, memudar masuk/keluar */}
                  <span
                    className={`absolute inset-y-1.5 left-0 w-[3px] rounded-full bg-brand-500 transition-[opacity,scale] duration-[var(--duration-quick)] ease-out ${active ? "scale-y-100 opacity-100" : "scale-y-0 opacity-0"}`}
                    aria-hidden
                  />
                  <span className="min-w-0">
                    <span className="block truncate">{i.label}</span>
                    {i.hint && <span className="block truncate font-mono text-[10px] text-white/40">{i.hint}</span>}
                  </span>
                  {i.count !== undefined && (
                    <span className={`rounded-md px-1.5 py-0.5 text-xs tabular-nums transition-colors duration-[var(--duration-quick)] ease-out ${active ? "bg-brand-500 text-white" : "bg-white/8 text-white/70"}`}>
                      {i.count}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </Collapse>
    </div>
  );
}

/** Menu samping panel admin. Di desktop menempel di kiri; di layar kecil jadi menu yang bisa dibuka. */
export function AdminSidebarNav({ groups, userName }: { groups: NavGroup[]; userName: string }) {
  const path = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const current = groups.flatMap((g) => g.items).find((i) => isActive(path, i.href));

  // Nomor urut animasi masuk: 0 untuk kepala sidebar, lalu judul dan menu tiap grup yang terlihat.
  const starts: number[] = [];
  let cursor = 1;
  for (const g of groups) {
    starts.push(cursor);
    const open = !g.collapsible || g.items.some((i) => isActive(path, i.href));
    cursor += (g.title ? 1 : 0) + (open ? g.items.length : 0);
  }
  const menu = groups.map((g, n) => <Group key={g.title ?? n} group={g} path={path} start={starts[n]} />);

  return (
    <>
      {/* Desktop: menempel di kiri setinggi layar, ikut diam saat halaman discroll */}
      <aside
        aria-label="Menu admin"
        className="aui-sidebar-in fixed bottom-0 left-0 top-16 z-20 hidden w-64 flex-col overflow-y-auto bg-brand-900 px-3 py-5 lg:flex"
      >
        <div className="aui-nav-item mb-5 px-3" style={{ "--i": 0 } as CSSProperties}>
          <p className="text-xs uppercase tracking-wider text-white/50">Panel admin</p>
          <p className="truncate text-sm font-semibold text-white">{userName}</p>
        </div>
        <nav>{menu}</nav>
      </aside>

      {/* Layar kecil */}
      <div className="px-4 pt-4 lg:hidden">
        <div className="aui-rise overflow-hidden rounded-2xl bg-brand-900">
          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-expanded={mobileOpen}
            className="flex w-full items-center justify-between px-4 py-3 text-left text-sm text-white"
          >
            <span>
              <span className="text-white/50">Menu admin: </span>
              <span className="font-semibold">{current?.label ?? "Dashboard"}</span>
            </span>
            <span className={`transition-transform duration-[var(--duration-fast)] ease-[var(--ease-smooth-out)] ${mobileOpen ? "rotate-90" : ""}`} aria-hidden>›</span>
          </button>
          <Collapse open={mobileOpen}>
            <nav className="max-h-[60vh] overflow-y-auto px-2 pb-2" onClick={(e) => (e.target as HTMLElement).closest("a") && setMobileOpen(false)}>
              {menu}
            </nav>
          </Collapse>
        </div>
      </div>
    </>
  );
}
