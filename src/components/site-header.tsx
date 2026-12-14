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
      <span className="rounded-lg bg-brand-600 px-1.5 py-1 font-mono text-xs font-semibold leading-none text-white" aria-hidden>
        LW
      </span>
      <span className="text-[17px] font-semibold tracking-tight text-ink">LaporWarga</span>
    </span>
  );
}

const navLink = "rounded-lg px-3 py-2 text-[15px] font-medium text-ink-muted hover:bg-black/5 hover:text-ink";

export async function SiteHeader() {
  const user = await getCurrentUser();
  const unread = user ? await prisma.notification.count({ where: { userId: user.id, isRead: false } }) : 0;
  const home = user ? homeForRole(user.role) : null;

  return (
    <>
      <header className="glass-strong sticky top-0 z-30 border-x-0 border-t-0 !border-b-black/5">
        <div className="flex h-16 w-full items-center justify-between gap-6 px-4 lg:px-8">
          <Link href="/" aria-label="LaporWarga, beranda">
            <Wordmark />
          </Link>

          {/* Desktop */}
          <nav className="hidden items-center gap-3 whitespace-nowrap md:flex lg:gap-6" aria-label="Utama">
            <Link href="/laporan" className={navLink}>Laporan publik</Link>
            {user && home && (
              <Link href={home} className={navLink}>{user.role === "warga" ? "Laporan saya" : "Dashboard"}</Link>
            )}
            {(!user || user.role === "warga") && (
              <Link href="/lapor" className={btn({ size: "sm" })}>+ Lapor</Link>
            )}
            {user ? (
              <>
                <BellLink unread={unread} />
                <span className="flex items-center gap-2 px-1 text-sm text-ink-subtle">
                  {user.name} <span className="font-semibold text-brand-700">{user.roleLabel}</span>
                </span>
                <form action={logout}>
                  <button className={btn({ variant: "ghost", size: "sm" })}>Keluar</button>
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
      className="relative grid size-11 place-items-center rounded-xl text-ink hover:bg-black/5"
    >
      <svg viewBox="0 0 24 24" className="size-[22px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0" />
      </svg>
      {unread > 0 && (
        <span className="absolute right-0.5 top-0.5 grid min-w-[18px] place-items-center rounded-full bg-st-ditolak px-1 text-[10px] font-bold leading-[18px] text-white">
          {unread > 99 ? "99+" : unread}
        </span>
      )}
    </Link>
  );
}
