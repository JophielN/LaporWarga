import "server-only";
import nodemailer, { type Transporter } from "nodemailer";

// Email bersifat opsional. Kalau SMTP_HOST belum diisi di .env, email hanya
// dicatat di log server sehingga aplikasi tetap berjalan saat development.
let transporter: Transporter | null | undefined;

function getTransporter() {
  if (transporter !== undefined) return transporter;
  const host = process.env.SMTP_HOST;
  transporter = host
    ? nodemailer.createTransport({
        host,
        port: Number(process.env.SMTP_PORT ?? 587),
        secure: process.env.SMTP_SECURE === "true",
        auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
      })
    : null;
  return transporter;
}

export function appUrl(path = "") {
  return `${process.env.APP_URL ?? "http://localhost:3000"}${path}`;
}

/** Kirim email; tidak pernah melempar error agar aksi utama tetap berhasil. */
export async function sendMail({ to, subject, text }: { to: string; subject: string; text: string }) {
  const t = getTransporter();
  if (!t) {
    console.info(`[email:nonaktif] ke=${to} subjek="${subject}"`);
    return;
  }
  try {
    await t.sendMail({ from: process.env.MAIL_FROM ?? "LaporWarga <no-reply@laporwarga.local>", to, subject, text });
  } catch (e) {
    console.error("[email:gagal]", subject, e);
  }
}
