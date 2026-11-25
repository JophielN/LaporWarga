import { readFile } from "node:fs/promises";
import path from "node:path";
import { CONTENT_TYPE_BY_EXT, SAFE_FILE_NAME, UPLOAD_DIR } from "@/lib/uploads";

export async function GET(_req: Request, ctx: RouteContext<"/api/uploads/[file]">) {
  const { file } = await ctx.params;

  // Tolak apa pun selain nama yang kita buat sendiri (mencegah path traversal).
  if (!SAFE_FILE_NAME.test(file)) {
    return new Response("Not found", { status: 404 });
  }

  try {
    const data = await readFile(path.join(UPLOAD_DIR, file));
    const ext = file.split(".").pop()!;
    return new Response(new Uint8Array(data), {
      headers: {
        "Content-Type": CONTENT_TYPE_BY_EXT[ext],
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
