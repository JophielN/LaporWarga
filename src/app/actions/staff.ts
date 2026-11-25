"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/dal";
import { NOTE_REQUIRED, PROOF_REQUIRED, STATUS_LABEL, canTransition, isStatusCode } from "@/lib/status";
import { MAX_PHOTOS, checkPhoto, savePhoto } from "@/lib/uploads";
import { emailNotice } from "@/lib/notify";

export type StaffFormState = { ok?: string; error?: string; errors?: Record<string, string> } | undefined;

async function requireStaff() {
  const user = await getCurrentUser();
  if (!user || (user.role !== "petugas" && user.role !== "admin")) return null;
  return user;
}

function refreshReport(ticketCode: string) {
  revalidatePath(`/laporan/${ticketCode}`);
  revalidatePath("/petugas");
  revalidatePath("/laporan");
  revalidatePath("/laporan-saya");
}

/** Ubah status laporan sesuai alur, catat riwayat, kirim notifikasi ke pelapor. */
export async function changeStatus(_prev: StaffFormState, formData: FormData): Promise<StaffFormState> {
  const staff = await requireStaff();
  if (!staff) return { error: "Hanya petugas atau admin yang dapat mengubah status." };

  const reportId = Number(formData.get("reportId"));
  const to = String(formData.get("to") ?? "");
  const note = String(formData.get("note") ?? "").trim().slice(0, 1000);

  const report = await prisma.report.findUnique({
    where: { id: reportId },
    select: { id: true, ticketCode: true, userId: true, assignedToId: true, statusId: true, status: { select: { code: true } } },
  });
  if (!report) return { error: "Laporan tidak ditemukan." };
  if (!isStatusCode(to) || !canTransition(report.status.code, to)) {
    return { error: `Status tidak bisa diubah dari ${report.status.code.toLowerCase()} ke ${to.toLowerCase()}.` };
  }

  const errors: Record<string, string> = {};
  if (NOTE_REQUIRED.includes(to) && note.length < 5) {
    errors.note = to === "DITOLAK" ? "Tulis alasan penolakan (min. 5 karakter)" : "Tulis catatan penanganan (min. 5 karakter)";
  }

  const files = formData.getAll("proof").filter((f): f is File => f instanceof File && f.size > 0);
  const proofs: { buffer: Buffer; ext: string }[] = [];
  if (PROOF_REQUIRED.includes(to)) {
    if (files.length === 0) errors.proof = "Lampirkan minimal 1 foto bukti penyelesaian";
    else if (files.length > MAX_PHOTOS) errors.proof = `Maksimal ${MAX_PHOTOS} foto`;
    else {
      for (const f of files) {
        const c = await checkPhoto(f);
        if (!c.ok) {
          errors.proof = c.error;
          break;
        }
        proofs.push(c);
      }
    }
  }
  if (Object.keys(errors).length > 0) return { errors };

  const [toStatus, urls] = await Promise.all([
    prisma.reportStatus.findUniqueOrThrow({ where: { code: to } }),
    Promise.all(proofs.map((p) => savePhoto(p.buffer, p.ext))),
  ]);

  // updateMany dengan statusId lama mencegah dua petugas mengubah status bersamaan.
  const updated = await prisma.$transaction(async (tx) => {
    const res = await tx.report.updateMany({
      where: { id: report.id, statusId: report.statusId },
      data: { statusId: toStatus.id, assignedToId: report.assignedToId ?? staff.id },
    });
    if (res.count === 0) return false;
    await tx.statusHistory.create({
      data: { reportId: report.id, fromStatusId: report.statusId, toStatusId: toStatus.id, changedById: staff.id, note: note || null },
    });
    if (urls.length > 0) {
      await tx.reportPhoto.createMany({ data: urls.map((url) => ({ reportId: report.id, url, kind: "BUKTI_SELESAI" as const, uploadedById: staff.id })) });
    }
    await tx.notification.create({
      data: {
        userId: report.userId,
        reportId: report.id,
        title: `Laporan ${report.ticketCode}: ${STATUS_LABEL[to]}`,
        body: note || `Status laporanmu berubah menjadi ${STATUS_LABEL[to].toLowerCase()}.`,
      },
    });
    return true;
  });
  if (!updated) return { error: "Status laporan baru saja diubah orang lain. Muat ulang halaman." };

  await emailNotice({
    userId: report.userId,
    reportId: report.id,
    ticketCode: report.ticketCode,
    title: `Laporan ${report.ticketCode}: ${STATUS_LABEL[to]}`,
    body: note || `Status laporanmu berubah menjadi ${STATUS_LABEL[to].toLowerCase()}.`,
  });

  refreshReport(report.ticketCode);
  return { ok: `Status diubah menjadi ${STATUS_LABEL[to]}.` };
}

/** Tugaskan laporan ke petugas (admin: ke siapa pun; petugas: ambil untuk diri sendiri). */
export async function assignReport(_prev: StaffFormState, formData: FormData): Promise<StaffFormState> {
  const staff = await requireStaff();
  if (!staff) return { error: "Tidak diizinkan." };

  const reportId = Number(formData.get("reportId"));
  const raw = String(formData.get("assigneeId") ?? "");
  const assigneeId: number | null = raw === "" ? null : Number(raw);
  if (assigneeId !== null && !Number.isInteger(assigneeId)) return { error: "Petugas tidak valid." };

  if (staff.role === "petugas") {
    // Petugas hanya bisa mengambil laporan untuk dirinya sendiri.
    if (assigneeId !== staff.id) return { error: "Petugas hanya dapat mengambil laporan untuk diri sendiri." };
  } else if (assigneeId !== null) {
    const ok = await prisma.user.findFirst({
      where: { id: assigneeId, isActive: true, role: { name: { in: ["petugas", "admin"] } } },
      select: { id: true },
    });
    if (!ok) return { error: "Petugas tidak ditemukan." };
  }

  const report = await prisma.report.update({
    where: { id: reportId },
    data: { assignedToId: assigneeId },
    select: { ticketCode: true },
  });
  refreshReport(report.ticketCode);
  return { ok: assigneeId ? "Penugasan disimpan." : "Penugasan dikosongkan." };
}

/** Moderasi: tampilkan / sembunyikan laporan dari halaman publik (admin saja). */
export async function setReportVisibility(_prev: StaffFormState, formData: FormData): Promise<StaffFormState> {
  const staff = await requireStaff();
  if (!staff || staff.role !== "admin") return { error: "Hanya admin yang dapat memoderasi." };

  const reportId = Number(formData.get("reportId"));
  const isPublic = formData.get("isPublic") === "true";
  const report = await prisma.report.update({ where: { id: reportId }, data: { isPublic }, select: { ticketCode: true } });
  refreshReport(report.ticketCode);
  return { ok: isPublic ? "Laporan ditampilkan ke publik." : "Laporan disembunyikan dari publik." };
}
