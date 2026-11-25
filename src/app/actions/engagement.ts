"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/dal";
import { canViewReport } from "@/lib/reports";
import { notify } from "@/lib/notify";

export type EngageState = { ok?: string; error?: string; errors?: Record<string, string[] | undefined> } | undefined;

async function loadReport(id: number) {
  return prisma.report.findUnique({
    where: { id },
    select: {
      id: true,
      ticketCode: true,
      title: true,
      userId: true,
      assignedToId: true,
      isPublic: true,
      category: { select: { isSensitive: true } },
      status: { select: { code: true } },
    },
  });
}

function refresh(ticketCode: string) {
  revalidatePath(`/laporan/${ticketCode}`);
  revalidatePath("/laporan");
}

/** Dukungan (+1): tandai "saya juga mengalami ini". Pelapor tidak bisa mendukung laporannya sendiri. */
export async function toggleUpvote(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/masuk");
  const report = await loadReport(Number(formData.get("reportId")));
  if (!report || !canViewReport(report, user) || report.userId === user.id) return;

  const key = { reportId_userId: { reportId: report.id, userId: user.id } };
  const existing = await prisma.upvote.findUnique({ where: key });
  if (existing) await prisma.upvote.delete({ where: key });
  else await prisma.upvote.create({ data: { reportId: report.id, userId: user.id } });

  refresh(report.ticketCode);
}

const CommentSchema = z.object({
  body: z.string().trim().min(2, "Komentar terlalu pendek").max(1000, "Komentar maksimal 1000 karakter"),
});

export async function addComment(_prev: EngageState, formData: FormData): Promise<EngageState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Masuk dulu untuk berkomentar." };
  const report = await loadReport(Number(formData.get("reportId")));
  if (!report || !canViewReport(report, user)) return { error: "Laporan tidak ditemukan." };

  const parsed = CommentSchema.safeParse({ body: formData.get("body") ?? "" });
  if (!parsed.success) return { errors: z.flattenError(parsed.error).fieldErrors };

  const hourAgo = new Date(Date.now() - 60 * 60 * 1000);
  if ((await prisma.comment.count({ where: { userId: user.id, createdAt: { gte: hourAgo } } })) >= 20) {
    return { error: "Terlalu banyak komentar dalam satu jam. Coba lagi nanti." };
  }

  await prisma.comment.create({ data: { reportId: report.id, userId: user.id, body: parsed.data.body } });

  // Beri tahu pelapor (kalau yang berkomentar orang lain) dan petugas yang menangani.
  const preview = parsed.data.body.length > 120 ? parsed.data.body.slice(0, 117) + "…" : parsed.data.body;
  const recipients = new Set<number>([report.userId, ...(report.assignedToId ? [report.assignedToId] : [])]);
  recipients.delete(user.id);
  for (const userId of recipients) {
    await notify({
      userId,
      reportId: report.id,
      ticketCode: report.ticketCode,
      title: `Komentar baru di ${report.ticketCode}`,
      body: `${user.role === "warga" ? user.name : `${user.name} (${user.roleLabel})`}: ${preview}`,
    });
  }

  refresh(report.ticketCode);
  return { ok: "Komentar terkirim." };
}

/** Hapus komentar: penulisnya sendiri atau admin. */
export async function deleteComment(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/masuk");
  const comment = await prisma.comment.findUnique({
    where: { id: Number(formData.get("commentId")) },
    select: { id: true, userId: true, report: { select: { ticketCode: true } } },
  });
  if (!comment || (comment.userId !== user.id && user.role !== "admin")) return;
  await prisma.comment.delete({ where: { id: comment.id } });
  refresh(comment.report.ticketCode);
}

const RatingSchema = z.object({
  score: z.coerce.number({ error: "Pilih jumlah bintang" }).int().min(1, "Pilih jumlah bintang").max(5),
  review: z.string().trim().max(500, "Ulasan maksimal 500 karakter").optional().default(""),
});

/** Pelapor menilai penanganan setelah laporan selesai (sekali saja). */
export async function rateReport(_prev: EngageState, formData: FormData): Promise<EngageState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Masuk dulu." };
  const report = await loadReport(Number(formData.get("reportId")));
  if (!report || report.userId !== user.id) return { error: "Hanya pelapor yang dapat memberi nilai." };
  if (report.status.code !== "SELESAI") return { error: "Nilai bisa diberikan setelah laporan selesai." };

  const parsed = RatingSchema.safeParse({ score: formData.get("score") || undefined, review: formData.get("review") ?? "" });
  if (!parsed.success) return { errors: z.flattenError(parsed.error).fieldErrors };

  if (await prisma.rating.findUnique({ where: { reportId: report.id }, select: { id: true } })) {
    return { error: "Laporan ini sudah dinilai." };
  }
  await prisma.rating.create({
    data: { reportId: report.id, userId: user.id, score: parsed.data.score, review: parsed.data.review || null },
  });

  if (report.assignedToId) {
    await notify({
      userId: report.assignedToId,
      reportId: report.id,
      ticketCode: report.ticketCode,
      title: `Penilaian ${parsed.data.score}/5 untuk ${report.ticketCode}`,
      body: parsed.data.review || "Pelapor memberi nilai tanpa ulasan.",
    });
  }

  refresh(report.ticketCode);
  revalidatePath("/admin/statistik");
  return { ok: "Terima kasih atas penilaianmu!" };
}
