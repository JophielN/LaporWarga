import Link from "next/link";
import { getCurrentUser } from "@/lib/dal";
import { homeForRole } from "@/lib/session";
import { logout } from "@/app/actions/auth";

export async function SiteHeader() {
  const user = await getCurrentUser();

  return (
    <header className="sticky top-0 z-10 border-b border-black/5 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
        <Link href="/" className="flex items-center gap-2 font-bold text-brand-900">
          <span className="grid size-8 place-items-center rounded-lg bg-brand-600 text-white" aria-hidden>
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1Z" />
              <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" />
            </svg>
          </span>
          <span className="hidden sm:inline">LaporWarga</span>
        </Link>

        <nav className="flex items-center gap-1 whitespace-nowrap text-sm sm:gap-2">
          <Link href="/laporan" className="rounded-lg px-2.5 py-2 font-medium text-neutral-700 hover:bg-neutral-100 sm:px-3">
            Laporan<span className="hidden sm:inline"> publik</span>
          </Link>
          {user ? (
            <>
              <Link href={homeForRole(user.role)} className="rounded-lg px-2.5 py-2 font-medium text-neutral-700 hover:bg-neutral-100 sm:px-3">
                {user.role === "warga" ? (
                  <>
                    <span className="sm:hidden">Saya</span>
                    <span className="hidden sm:inline">Laporan Saya</span>
                  </>
                ) : (
                  "Dashboard"
                )}
              </Link>
              {user.role === "warga" && (
                <Link href="/lapor" className="rounded-lg bg-brand-600 px-2.5 py-2 font-semibold text-white hover:bg-brand-700 sm:px-3">
                  + Lapor
                </Link>
              )}
              <span className="hidden text-neutral-500 md:inline">
                {user.name} · <span className="font-medium text-brand-700">{user.roleLabel}</span>
              </span>
              <form action={logout}>
                <button className="rounded-lg border border-neutral-200 px-2.5 py-2 font-medium sm:px-3 text-neutral-700 hover:bg-neutral-50">
                  Keluar
                </button>
              </form>
            </>
          ) : (
            <>
              <Link href="/masuk" className="hidden rounded-lg px-3 py-2 font-medium text-neutral-700 hover:bg-neutral-100 sm:block">
                Masuk
              </Link>
              <Link href="/daftar" className="rounded-lg bg-brand-600 px-4 py-2 font-semibold text-white hover:bg-brand-700">
                Daftar
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
