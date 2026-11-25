import type { Metadata } from "next";
import { requireUser } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { markAllRead } from "@/app/actions/notifications";
import { Card, PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Notifikasi" };

const dateTime = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" });

export default async function NotificationsPage() {
  const user = await requireUser();
  const items = await prisma.notification.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: { id: true, title: true, body: true, isRead: true, createdAt: true },
  });
  const unread = items.filter((n) => !n.isRead).length;

  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <PageHeader
        title="Notifikasi"
        subtitle={unread > 0 ? `${unread} belum dibaca` : "Semua sudah dibaca"}
        action={
          unread > 0 ? (
            <form action={markAllRead}>
              <button className="rounded-xl border border-neutral-300 bg-white px-4 py-2 text-sm font-semibold text-neutral-700 hover:bg-neutral-50">
                Tandai semua dibaca
              </button>
            </form>
          ) : undefined
        }
      />

      {items.length === 0 ? (
        <Card className="p-10 text-center text-neutral-600">Belum ada notifikasi.</Card>
      ) : (
        <Card className="divide-y divide-black/5 overflow-hidden">
          {items.map((n) => (
            <a
              key={n.id}
              href={`/notifikasi/${n.id}`}
              className={`flex gap-3 px-5 py-4 transition hover:bg-neutral-50 ${n.isRead ? "" : "bg-brand-50/60"}`}
            >
              <span className={`mt-1.5 size-2 shrink-0 rounded-full ${n.isRead ? "bg-transparent" : "bg-brand-600"}`} aria-hidden />
              <span className="min-w-0">
                <span className={`block text-sm ${n.isRead ? "text-neutral-800" : "font-semibold text-neutral-900"}`}>{n.title}</span>
                <span className="mt-0.5 block text-sm text-neutral-600">{n.body}</span>
                <time className="mt-1 block text-xs text-neutral-500">{dateTime.format(n.createdAt)}</time>
              </span>
              {!n.isRead && <span className="sr-only">(belum dibaca)</span>}
            </a>
          ))}
        </Card>
      )}
    </main>
  );
}
