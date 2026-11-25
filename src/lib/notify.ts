import "server-only";
import { prisma } from "@/lib/prisma";
import { appUrl, sendMail } from "@/lib/mail";

type Notice = { userId: number; reportId: number; ticketCode: string; title: string; body: string };

/** Kirim email untuk notifikasi yang sudah tersimpan (dipanggil setelah transaksi selesai). */
export async function emailNotice(n: Notice) {
  const user = await prisma.user.findUnique({ where: { id: n.userId }, select: { email: true, name: true, isActive: true } });
  if (!user?.isActive) return;
  await sendMail({
    to: user.email,
    subject: n.title,
    text: `Halo ${user.name},\n\n${n.body}\n\nLihat laporan: ${appUrl(`/laporan/${n.ticketCode}`)}\n\n— LaporWarga`,
  });
}

/** Simpan notifikasi di aplikasi lalu kirim emailnya. */
export async function notify(n: Notice) {
  await prisma.notification.create({ data: { userId: n.userId, reportId: n.reportId, title: n.title, body: n.body } });
  await emailNotice(n);
}
