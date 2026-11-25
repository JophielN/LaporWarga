import { NextResponse, type NextRequest } from "next/server";
import { decrypt, homeForRole, SESSION_COOKIE, type RoleName } from "@/lib/session";

// Pemeriksaan cepat (optimistic) berbasis cookie. Pemeriksaan sebenarnya tetap
// dilakukan di server lewat requireUser() di setiap halaman.
const protectedRoutes: Record<string, RoleName[]> = {
  "/laporan-saya": ["warga"],
  "/lapor": ["warga"],
  "/petugas": ["petugas", "admin"],
  "/admin": ["admin"],
  "/dashboard": [],
  "/notifikasi": [],
};
const authRoutes = ["/masuk", "/daftar"];

export async function proxy(req: NextRequest) {
  const path = req.nextUrl.pathname;
  const session = await decrypt(req.cookies.get(SESSION_COOKIE)?.value);

  const match = Object.keys(protectedRoutes).find((p) => path === p || path.startsWith(p + "/"));
  if (match) {
    if (!session) return NextResponse.redirect(new URL("/masuk", req.nextUrl));
    const allowed = protectedRoutes[match];
    if (allowed.length > 0 && !allowed.includes(session.role)) {
      return NextResponse.redirect(new URL(homeForRole(session.role), req.nextUrl));
    }
  }

  if (session && authRoutes.includes(path)) {
    return NextResponse.redirect(new URL(homeForRole(session.role), req.nextUrl));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|contoh/).*)"],
};
