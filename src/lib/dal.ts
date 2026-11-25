import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession, homeForRole, type RoleName } from "@/lib/session";

export type CurrentUser = {
  id: number;
  name: string;
  email: string;
  role: RoleName;
  roleLabel: string;
};

/**
 * Data Access Layer: satu-satunya tempat membaca sesi + user.
 * Selalu cek ulang ke database, jadi akun yang dinonaktifkan langsung tidak bisa masuk.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await getSession();
  if (!session) return null;

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { id: true, name: true, email: true, isActive: true, role: { select: { name: true, label: true } } },
  });
  if (!user || !user.isActive) return null;

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role.name as RoleName,
    roleLabel: user.role.label,
  };
});

/** Wajib login; kalau perannya tidak diizinkan, kembalikan ke halaman perannya sendiri. */
export async function requireUser(...allowed: RoleName[]) {
  const user = await getCurrentUser();
  if (!user) redirect("/masuk");
  if (allowed.length > 0 && !allowed.includes(user.role)) redirect(homeForRole(user.role));
  return user;
}
