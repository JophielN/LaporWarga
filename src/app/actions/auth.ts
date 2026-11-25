"use server";

import bcrypt from "bcryptjs";
import { z } from "zod";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { createSession, deleteSession, homeForRole, type RoleName } from "@/lib/session";

export type FormState =
  | {
      errors?: Record<string, string[] | undefined>;
      message?: string;
      values?: Record<string, string>;
    }
  | undefined;

const SignupSchema = z
  .object({
    name: z.string().trim().min(3, "Nama minimal 3 karakter").max(80),
    email: z.email("Format email tidak valid").trim().toLowerCase(),
    phone: z
      .string()
      .trim()
      .regex(/^(\+62|0)8\d{7,12}$/, "Nomor HP tidak valid, contoh: 081234567890")
      .optional()
      .or(z.literal("")),
    password: z
      .string()
      .min(8, "Password minimal 8 karakter")
      .regex(/[a-zA-Z]/, "Password harus mengandung huruf")
      .regex(/[0-9]/, "Password harus mengandung angka"),
    confirm: z.string(),
  })
  .refine((d) => d.password === d.confirm, { path: ["confirm"], message: "Konfirmasi password tidak sama" });

const LoginSchema = z.object({
  email: z.email("Format email tidak valid").trim().toLowerCase(),
  password: z.string().min(1, "Password wajib diisi"),
});

export async function signup(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = Object.fromEntries(formData) as Record<string, string>;
  const parsed = SignupSchema.safeParse(raw);
  const values = { name: raw.name ?? "", email: raw.email ?? "", phone: raw.phone ?? "" };

  if (!parsed.success) {
    return { errors: z.flattenError(parsed.error).fieldErrors, values };
  }
  const { name, email, phone, password } = parsed.data;

  const exists = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (exists) {
    return { errors: { email: ["Email sudah terdaftar, silakan masuk"] }, values };
  }

  const wargaRole = await prisma.role.findUniqueOrThrow({ where: { name: "warga" } });
  const user = await prisma.user.create({
    data: {
      name,
      email,
      phone: phone || null,
      passwordHash: await bcrypt.hash(password, 10),
      roleId: wargaRole.id,
    },
  });

  await createSession(user.id, "warga");
  redirect(homeForRole("warga"));
}

export async function login(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = Object.fromEntries(formData) as Record<string, string>;
  const parsed = LoginSchema.safeParse(raw);
  const values = { email: raw.email ?? "" };

  if (!parsed.success) {
    return { errors: z.flattenError(parsed.error).fieldErrors, values };
  }
  const { email, password } = parsed.data;

  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, passwordHash: true, isActive: true, role: { select: { name: true } } },
  });

  // Pesan sengaja sama untuk email tidak ada / password salah.
  const ok = user ? await bcrypt.compare(password, user.passwordHash) : false;
  if (!user || !ok) {
    return { message: "Email atau password salah", values };
  }
  if (!user.isActive) {
    return { message: "Akun kamu dinonaktifkan. Hubungi admin.", values };
  }

  const role = user.role.name as RoleName;
  await createSession(user.id, role);
  redirect(homeForRole(role));
}

export async function logout() {
  await deleteSession();
  redirect("/masuk");
}
