import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/dal";

// Buka satu notifikasi: tandai sudah dibaca, lalu arahkan ke laporannya.
export async function GET(req: Request, ctx: RouteContext<"/notifikasi/[id]">) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.redirect(new URL("/masuk", req.url));

  const { id } = await ctx.params;
  const notif = await prisma.notification.findFirst({
    where: { id: Number(id) || 0, userId: user.id },
    select: { id: true, report: { select: { ticketCode: true } } },
  });
  if (!notif) return NextResponse.redirect(new URL("/notifikasi", req.url));

  await prisma.notification.update({ where: { id: notif.id }, data: { isRead: true } });
  return NextResponse.redirect(new URL(notif.report ? `/laporan/${notif.report.ticketCode}` : "/notifikasi", req.url));
}
