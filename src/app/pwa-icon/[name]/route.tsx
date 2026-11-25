import { brandIcon } from "@/lib/brand-icon";

// Ikon untuk manifest PWA: /pwa-icon/192, /pwa-icon/512, /pwa-icon/maskable
export async function GET(_req: Request, ctx: RouteContext<"/pwa-icon/[name]">) {
  const { name } = await ctx.params;
  if (name === "192") return brandIcon(192);
  if (name === "512") return brandIcon(512);
  if (name === "maskable") return brandIcon(512, { padding: 80 });
  return new Response("Not found", { status: 404 });
}
