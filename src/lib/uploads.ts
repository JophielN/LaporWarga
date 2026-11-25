import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

// Foto disimpan di luar folder public/ supaya tetap bisa disajikan saat production
// (lewat route /api/uploads/[file]). Nanti bisa diganti Cloudinary/S3 cukup di file ini.
// Di server, arahkan UPLOAD_DIR ke disk/volume permanen (mis. /data/uploads).
export const UPLOAD_DIR = process.env.UPLOAD_DIR
  ? path.resolve(process.env.UPLOAD_DIR)
  : path.join(process.cwd(), "storage", "uploads");

export const MAX_PHOTOS = 3;
export const MAX_PHOTO_BYTES = 1.5 * 1024 * 1024;

const EXT_BY_TYPE: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export const CONTENT_TYPE_BY_EXT: Record<string, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

/** Nama file yang boleh disajikan: uuid + ekstensi yang diizinkan. */
export const SAFE_FILE_NAME = /^[0-9a-f-]{36}\.(jpg|png|webp)$/;

/** Cek tanda tangan biner file, bukan hanya MIME yang dikirim browser. */
function sniffType(buf: Buffer): string | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (buf.length >= 12 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") return "image/webp";
  return null;
}

export type PhotoCheck = { ok: true; buffer: Buffer; ext: string } | { ok: false; error: string };

export async function checkPhoto(file: File): Promise<PhotoCheck> {
  if (file.size === 0) return { ok: false, error: "File foto kosong" };
  if (file.size > MAX_PHOTO_BYTES) return { ok: false, error: "Ukuran tiap foto maksimal 1,5 MB" };
  const buffer = Buffer.from(await file.arrayBuffer());
  const type = sniffType(buffer);
  if (!type) return { ok: false, error: "Foto harus berformat JPG, PNG, atau WEBP" };
  return { ok: true, buffer, ext: EXT_BY_TYPE[type] };
}

/** Simpan foto yang sudah lolos checkPhoto(); kembalikan URL publiknya. */
export async function savePhoto(buffer: Buffer, ext: string) {
  await mkdir(UPLOAD_DIR, { recursive: true });
  const name = `${randomUUID()}.${ext}`;
  await writeFile(path.join(UPLOAD_DIR, name), buffer);
  return `/api/uploads/${name}`;
}
