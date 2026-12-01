"use server";

import bcrypt from "bcryptjs";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/dal";
import { MAX_SLA_HOURS } from "@/lib/status";

export type AdminFormState =
  | { ok?: string; error?: string; errors?: Record<string, string[] | undefined>; values?: Record<string, string> }
  | undefined;

/** Nilai teks dari form (tanpa password) untuk mengisi ulang form saat ada error. */
function keep(formData: FormData, keys: string[]) {
  return Object.fromEntries(keys.map((k) => [k, String(formData.get(k) ?? "")]));
}

async function requireAdmin() {
  const user = await getCurrentUser();
  return user?.role === "admin" ? user : null;
}

const checkbox = z.preprocess((v) => v === "on" || v === "true", z.boolean());

function slugify(s: string) {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

// ---------- Kategori ----------

const CategorySchema = z.object({
  id: z.coerce.number().int().positive().optional(),
  name: z.string().trim().min(3, "Nama minimal 3 karakter").max(60),
  icon: z.string().trim().max(8, "Ikon maksimal 1 emoji").optional().default(""),
  description: z.string().trim().max(200).optional().default(""),
  agencyId: z.coerce.number().int().positive().optional(),
  slaHours: z.coerce.number({ error: "Isi angka jam" }).int("Isi angka bulat").min(1, "Minimal 1 jam").max(MAX_SLA_HOURS, `Maksimal ${MAX_SLA_HOURS} jam (2 minggu)`),
  isSensitive: checkbox,
  isActive: checkbox,
});

export async function saveCategory(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  if (!(await requireAdmin())) return { error: "Hanya admin." };

  const parsed = CategorySchema.safeParse({
    id: formData.get("id") || undefined,
    name: formData.get("name") ?? "",
    icon: formData.get("icon") ?? "",
    description: formData.get("description") ?? "",
    agencyId: formData.get("agencyId") || undefined,
    slaHours: formData.get("slaHours") ?? "",
    isSensitive: formData.get("isSensitive"),
    isActive: formData.get("isActive"),
  });
  const values = keep(formData, ["name", "icon", "description", "agencyId", "slaHours"]);
  if (!parsed.success) return { errors: z.flattenError(parsed.error).fieldErrors, values };
  const { id, ...d } = parsed.data;

  const clash = await prisma.category.findFirst({ where: { name: { equals: d.name, mode: "insensitive" }, NOT: id ? { id } : undefined } });
  if (clash) return { errors: { name: ["Nama kategori sudah dipakai"] }, values };

  const data = {
    name: d.name,
    icon: d.icon || null,
    description: d.description || null,
    agencyId: d.agencyId ?? null,
    slaHours: d.slaHours,
    isSensitive: d.isSensitive,
    isActive: d.isActive,
  };

  if (id) {
    await prisma.category.update({ where: { id }, data });
  } else {
    let slug = slugify(d.name) || "kategori";
    if (await prisma.category.findUnique({ where: { slug } })) slug = `${slug}-${Date.now().toString(36)}`;
    await prisma.category.create({ data: { ...data, slug } });
  }

  revalidatePath("/admin/kategori");
  revalidatePath("/");
  return { ok: id ? "Kategori disimpan." : `Kategori "${d.name}" ditambahkan.` };
}

// ---------- Pengguna ----------

const StaffSchema = z.object({
  name: z.string().trim().min(3, "Nama minimal 3 karakter").max(80),
  email: z.email("Format email tidak valid").trim().toLowerCase(),
  password: z.string().min(8, "Password minimal 8 karakter").regex(/[a-zA-Z]/, "Harus ada huruf").regex(/[0-9]/, "Harus ada angka"),
  role: z.enum(["petugas", "admin"], { error: "Pilih peran" }),
  areaId: z.coerce.number().int().positive().optional(),
});

export async function createStaffUser(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  if (!(await requireAdmin())) return { error: "Hanya admin." };

  const parsed = StaffSchema.safeParse({
    name: formData.get("name") ?? "",
    email: formData.get("email") ?? "",
    password: formData.get("password") ?? "",
    role: formData.get("role") ?? "",
    areaId: formData.get("areaId") || undefined,
  });
  const values = keep(formData, ["name", "email", "role", "areaId"]);
  if (!parsed.success) return { errors: z.flattenError(parsed.error).fieldErrors, values };
  const d = parsed.data;

  if (await prisma.user.findUnique({ where: { email: d.email }, select: { id: true } })) {
    return { errors: { email: ["Email sudah terdaftar"] }, values };
  }
  const role = await prisma.role.findUniqueOrThrow({ where: { name: d.role } });
  await prisma.user.create({
    data: { name: d.name, email: d.email, passwordHash: await bcrypt.hash(d.password, 10), roleId: role.id, areaId: d.areaId ?? null },
  });

  revalidatePath("/admin/pengguna");
  revalidatePath("/admin");
  return { ok: `Akun ${d.role} untuk ${d.name} dibuat. Berikan password awal kepada yang bersangkutan.` };
}

export async function updateUser(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const admin = await requireAdmin();
  if (!admin) return { error: "Hanya admin." };

  const userId = Number(formData.get("userId"));
  const roleName = String(formData.get("role") ?? "");
  const isActive = formData.get("isActive") === "on";

  if (userId === admin.id) return { error: "Kamu tidak bisa mengubah peran atau menonaktifkan akunmu sendiri." };
  if (!["warga", "petugas", "admin"].includes(roleName)) return { error: "Peran tidak valid." };

  const role = await prisma.role.findUniqueOrThrow({ where: { name: roleName } });
  const user = await prisma.user.update({ where: { id: userId }, data: { roleId: role.id, isActive }, select: { name: true } });

  // Laporan yang ditugaskan ke akun yang bukan staf lagi dilepas.
  if (!isActive || roleName === "warga") {
    await prisma.report.updateMany({ where: { assignedToId: userId }, data: { assignedToId: null } });
  }

  revalidatePath("/admin/pengguna");
  return { ok: `${user.name}: ${role.label}, ${isActive ? "aktif" : "nonaktif"}.` };
}

// ---------- Wilayah ----------

const AreaSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter").max(80),
  type: z.enum(["KECAMATAN", "KELURAHAN", "RW"], { error: "Pilih jenis wilayah" }),
  parentId: z.coerce.number().int().positive().optional(),
});

const PARENT_TYPE = { KECAMATAN: null, KELURAHAN: "KECAMATAN", RW: "KELURAHAN" } as const;

export async function createArea(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  if (!(await requireAdmin())) return { error: "Hanya admin." };

  const parsed = AreaSchema.safeParse({
    name: formData.get("name") ?? "",
    type: formData.get("type") ?? "",
    parentId: formData.get("parentId") || undefined,
  });
  const values = keep(formData, ["name", "type", "parentId"]);
  if (!parsed.success) return { errors: z.flattenError(parsed.error).fieldErrors, values };
  const d = parsed.data;

  const needParent = PARENT_TYPE[d.type];
  if (needParent) {
    const parent = d.parentId ? await prisma.area.findUnique({ where: { id: d.parentId } }) : null;
    if (!parent || parent.type !== needParent) {
      return { values, errors: { parentId: [`${d.type === "RW" ? "RW" : "Kelurahan"} harus berada di bawah ${needParent.toLowerCase()}`] } };
    }
  }
  const dup = await prisma.area.findFirst({
    where: { name: { equals: d.name, mode: "insensitive" }, type: d.type, parentId: needParent ? d.parentId : null },
  });
  if (dup) return { errors: { name: ["Wilayah dengan nama ini sudah ada di induk yang sama"] }, values };

  await prisma.area.create({ data: { name: d.name, type: d.type, parentId: needParent ? d.parentId : null } });
  revalidatePath("/admin/wilayah");
  return { ok: `${d.name} ditambahkan.` };
}
