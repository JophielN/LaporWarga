import Link from "next/link";
import { getCurrentUser } from "@/lib/dal";
import { homeForRole } from "@/lib/session";
import { logout } from "@/app/actions/auth";

export async function SiteHeader() {
  const user = await getCurrentUser();

  return (
    <header className="sticky top-0 z-10 border-b border-black/5 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
        <Link href="/" className="flex items-center gap-2 font-bold text-brand-900">
          <span className="grid size-8 place-items-center rounded-lg bg-brand-600 text-white" aria-hidden>
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1Z" />
              <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" />
            </svg>
          </span>
          LaporWarga
        </Link>

        <nav className="flex items-center gap-2 text-sm">
          {user ? (
            <>
              <Link href={homeForRole(user.role)} className="hidden rounded-lg px-3 py-2 font-medium text-neutral-700 hover:bg-neutral-100 sm:block">
                {user.role === "warga" ? "Laporan Saya" : "Dashboard"}
              </Link>
              <span className="hidden text-neutral-500 md:inline">
                {user.name} · <span className="font-medium text-brand-700">{user.roleLabel}</span>
              </span>
              <form action={logout}>
                <button className="rounded-lg border border-neutral-200 px-3 py-2 font-medium text-neutral-700 hover:bg-neutral-50">
                  Keluar
                </button>
              </form>
            </>
          ) : (
            <>
              <Link href="/masuk" className="rounded-lg px-3 py-2 font-medium text-neutral-700 hover:bg-neutral-100">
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
