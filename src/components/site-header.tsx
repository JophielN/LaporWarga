import Link from "next/link";
import { getCurrentUser } from "@/lib/dal";
import { homeForRole } from "@/lib/session";
import { logout } from "@/app/actions/auth";
import { prisma } from "@/lib/prisma";
import { btn } from "@/components/ui";
import { BottomNav } from "@/components/bottom-nav";

export function Wordmark() {
  return (
    <span className="flex items-center gap-2">
      <span className="bg-ink px-1.5 py-0.5 font-display text-lg font-extrabold leading-none text-accent-400" aria-hidden>
        LW
      </span>
      <span className="font-display text-[22px] font-bold uppercase leading-none tracking-[0.12em] text-ink">LaporWarga</span>
    </span>
  );
}

const navLink = "font-display text-[17px] font-semibold uppercase tracking-[0.08em] text-ink-muted hover:text-ink";

export async function SiteHeader() {
  const user = await getCurrentUser();
  const unread = user ? await prisma.notification.count({ where: { userId: user.id, isRead: false } }) : 0;
  const home = user ? homeForRole(user.role) : null;

  return (
    <>
      <header className="sticky top-0 z-30 border-b-2 border-ink bg-canvas">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
          <Link href="/" aria-label="LaporWarga, beranda">
            <Wordmark />
          </Link>

          {/* Desktop */}
          <nav className="hidden items-center gap-6 whitespace-nowrap md:flex" aria-label="Utama">
            <Link href="/laporan" className={navLink}>Laporan publik</Link>
            {user && home && (
              <Link href={home} className={navLink}>{user.role === "warga" ? "Laporan saya" : "Dashboard"}</Link>
            )}
            {(!user || user.role === "warga") && (
              <Link href="/lapor" className={btn({ variant: "accent", size: "sm" })}>+ Lapor</Link>
            )}
            {user ? (
              <>
                <BellLink unread={unread} />
                <span className="text-sm text-ink-muted">
                  {user.name} · <span className="font-semibold text-brand-700">{user.roleLabel}</span>
                </span>
                <form action={logout}>
                  <button className={btn({ variant: "secondary", size: "sm" })}>Keluar</button>
                </form>
              </>
            ) : (
              <>
                <Link href="/masuk" className={navLink}>Masuk</Link>
                <Link href="/daftar" className={btn({ size: "sm" })}>Daftar</Link>
              </>
            )}
          </nav>

          {/* HP: menu utama ada di bawah layar */}
          <div className="flex items-center gap-1 md:hidden">
            {user ? (
              <form action={logout}>
                <button className="min-h-11 px-2 text-[15px] font-semibold text-brand-700">Keluar</button>
              </form>
            ) : (
              <Link href="/masuk" className="grid min-h-11 place-items-center px-2 text-[15px] font-semibold text-brand-700">
                Masuk
              </Link>
            )}
          </div>
        </div>
      </header>

      <BottomNav role={user?.role ?? null} home={home} unread={unread} />
    </>
  );
}

function BellLink({ unread }: { unread: number }) {
  return (
    <Link
      href="/notifikasi"
      aria-label={unread > 0 ? `Kabar, ${unread} belum dibaca` : "Kabar"}
      className="relative grid size-11 place-items-center text-ink hover:bg-ink/5"
    >
      <svg viewBox="0 0 24 24" className="size-[22px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0" />
      </svg>
      {unread > 0 && (
        <span className="absolute right-0.5 top-0.5 grid min-w-[19px] place-items-center border-[1.5px] border-ink bg-accent-400 px-1 font-display text-xs font-bold leading-4 text-ink">
          {unread > 99 ? "99+" : unread}
        </span>
      )}
    </Link>
  );
}
