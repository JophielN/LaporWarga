/**
 * Buat (atau naikkan jadi) akun admin. Aman untuk produksi: tidak menghapus data apa pun.
 *
 *   npm run admin:create -- --email admin@domainmu.id --name "Nama Admin"
 *
 * Password ditanyakan di terminal (tidak tampil di layar dan tidak tersimpan di riwayat).
 * Database yang dipakai = DATABASE_URL di .env, atau set DATABASE_URL di terminal untuk
 * menunjuk database produksi.
 */
import "dotenv/config";
import bcrypt from "bcryptjs";
import { createInterface } from "node:readline";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { ensureBaseData } from "./base-data";

function arg(name: string) {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

/** Baca password tanpa menampilkannya. */
function askHidden(question: string): Promise<string> {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    const out = rl as unknown as { _writeToOutput: (s: string) => void; output: NodeJS.WriteStream };
    let muted = false;
    out._writeToOutput = (s: string) => {
      if (!muted) out.output.write(s);
    };
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write("\n");
      resolve(answer);
    });
    muted = true;
  });
}

async function main() {
  const email = arg("email")?.trim().toLowerCase();
  const name = arg("name")?.trim() || "Admin";
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    console.error('Pakai: npm run admin:create -- --email admin@domainmu.id --name "Nama Admin"');
    process.exit(1);
  }

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  try {
    // Database baru hasil "migrate deploy" masih kosong: siapkan peran, status, kategori awal.
    await ensureBaseData(prisma);
    const role = await prisma.role.findUniqueOrThrow({ where: { name: "admin" } });

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      await prisma.user.update({ where: { id: existing.id }, data: { roleId: role.id, isActive: true } });
      console.log(`Akun ${email} sekarang berperan Admin (password tidak diubah).`);
      return;
    }

    const password = await askHidden("Password admin (min. 8 karakter, huruf + angka): ");
    if (password.length < 8 || !/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
      console.error("Password terlalu lemah. Tidak ada yang dibuat.");
      process.exit(1);
    }
    await prisma.user.create({ data: { name, email, passwordHash: await bcrypt.hash(password, 10), roleId: role.id } });
    console.log(`Admin ${email} dibuat. Masuk lewat /masuk, lalu tambahkan kategori & wilayah di menu Admin.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
