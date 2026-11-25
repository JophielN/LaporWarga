import { access, constants, mkdir } from "node:fs/promises";
import { prisma } from "@/lib/prisma";
import { UPLOAD_DIR } from "@/lib/uploads";

// Dipakai hosting (Railway/Render/VPS) untuk mengecek aplikasi sehat:
// database bisa dihubungi dan folder foto bisa ditulis.
export async function GET() {
  const checks = { database: false, uploads: false };
  try {
    await prisma.$queryRaw`SELECT 1`;
    checks.database = true;
  } catch {}
  try {
    await mkdir(UPLOAD_DIR, { recursive: true });
    await access(UPLOAD_DIR, constants.W_OK);
    checks.uploads = true;
  } catch {}

  const ok = checks.database && checks.uploads;
  return Response.json({ ok, ...checks }, { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
