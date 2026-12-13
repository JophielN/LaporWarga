"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/dal";
import { MAX_REPORTS_PER_DAY, ticketCode } from "@/lib/reports";
import { MAX_PHOTOS, checkPhoto, savePhoto } from "@/lib/uploads";
import { emailNotice } from "@/lib/notify";
import { resolveAreaFromLocation } from "@/lib/geocode";

export type ReportFormState = { errors?: Record<string, string[] | undefined>; message?: string } | undefined;

const ReportSchema = z.object({
  categoryId: z.coerce.number({ error: "Pilih kategori" }).int().positive("Pilih kategori"),
  title: z.string().trim().min(5, "Judul minimal 5 karakter").max(120, "Judul maksimal 120 karakter"),
  description: z.string().trim().min(20, "Ceritakan kejadiannya minimal 20 karakter").max(2000, "Deskripsi maksimal 2000 karakter"),
  address: z.string().trim().max(200, "Alamat maksimal 200 karakter").optional().default(""),
  latitude: z.coerce.number({ error: "Tandai lokasi di peta" }).min(-11, "Lokasi di luar Indonesia").max(6.5, "Lokasi di luar Indonesia"),
  longitude: z.coerce.number({ error: "Tandai lokasi di peta" }).min(94, "Lokasi di luar Indonesia").max(141.5, "Lokasi di luar Indonesia"),
  isAnonymous: z.preprocess((v) => v === "on" || v === "true", z.boolean()),
});

export async function createReport(_prev: ReportFormState, formData: FormData): Promise<ReportFormState> {
  const user = await getCurrentUser();
  if (!user) redirect("/masuk");
  if (user.role !== "warga") return { message: "Hanya akun warga yang dapat membuat laporan." };

  const parsed = ReportSchema.safeParse({
    categoryId: formData.get("categoryId") || undefined,
    title: formData.get("title") ?? "",
    description: formData.get("description") ?? "",
    address: formData.get("address") ?? "",
    latitude: formData.get("latitude") || undefined,
    longitude: formData.get("longitude") || undefined,
    isAnonymous: formData.get("isAnonymous"),
  });
  const errors: Record<string, string[] | undefined> = parsed.success ? {} : z.flattenError(parsed.error).fieldErrors;

  // Foto: 1–3, divalidasi dari isi file.
  const files = formData.getAll("photos").filter((f): f is File => f instanceof File && f.size > 0);
  const photos: { buffer: Buffer; ext: string }[] = [];
  if (files.length === 0) errors.photos = ["Lampirkan minimal 1 foto sebagai bukti"];
  else if (files.length > MAX_PHOTOS) errors.photos = [`Maksimal ${MAX_PHOTOS} foto`];
  else {
    for (const f of files) {
      const check = await checkPhoto(f);
      if (!check.ok) {
        errors.photos = [check.error];
        break;
      }
      photos.push(check);
    }
  }

  if (!parsed.success || errors.photos) return { errors };
  const data = parsed.data;

  const category = await prisma.category.findFirst({ where: { id: data.categoryId, isActive: true }, select: { id: true } });
  if (!category) return { errors: { categoryId: ["Kategori tidak ditemukan"] } };

  // Batas laporan per hari untuk mencegah spam.
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const recent = await prisma.report.count({ where: { userId: user.id, createdAt: { gte: since } } });
  if (recent >= MAX_REPORTS_PER_DAY) {
    return { message: `Batas ${MAX_REPORTS_PER_DAY} laporan per 24 jam sudah tercapai. Coba lagi besok.` };
  }

  // Kelurahan ditentukan dari titik di peta; yang belum terdaftar ditambahkan otomatis.
  let area: { id: number } | null;
  try {
    area = await resolveAreaFromLocation(data.latitude, data.longitude);
  } catch (e) {
    console.error("[lapor] kelurahan gagal dicari:", (e as Error).message);
    return { errors: { latitude: ["Kelurahan belum bisa dikenali dari peta. Coba kirim lagi sebentar lagi."] } };
  }
  if (!area) return { errors: { latitude: ["Kelurahan tidak dikenali di titik ini. Geser pin ke lokasi pemukiman terdekat."] } };

  const [received, urls] = await Promise.all([
    prisma.reportStatus.findUniqueOrThrow({ where: { code: "DITERIMA" } }),
    Promise.all(photos.map((p) => savePhoto(p.buffer, p.ext))),
  ]);

  const report = await prisma.$transaction(async (tx) => {
    const created = await tx.report.create({
      data: {
        ticketCode: `TMP-${crypto.randomUUID()}`,
        userId: user.id,
        categoryId: category.id,
        areaId: area.id,
        statusId: received.id,
        title: data.title,
        description: data.description,
        address: data.address || null,
        latitude: data.latitude,
        longitude: data.longitude,
        isAnonymous: data.isAnonymous,
        photos: { create: urls.map((url) => ({ url, uploadedById: user.id })) },
        history: { create: { toStatusId: received.id, changedById: user.id, note: "Laporan dibuat oleh warga." } },
      },
    });
    const code = ticketCode(created.id, created.createdAt);
    await tx.notification.create({
      data: {
        userId: user.id,
        reportId: created.id,
        title: `Laporan ${code} diterima`,
        body: "Laporanmu sudah masuk dan menunggu verifikasi petugas.",
      },
    });
    return tx.report.update({ where: { id: created.id }, data: { ticketCode: code } });
  });

  await emailNotice({
    userId: user.id,
    reportId: report.id,
    ticketCode: report.ticketCode,
    title: `Laporan ${report.ticketCode} diterima`,
    body: "Laporanmu sudah masuk dan menunggu verifikasi petugas.",
  });

  redirect(`/laporan/${report.ticketCode}?baru=1`);
}
