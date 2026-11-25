import type { Metadata } from "next";
import { AuthShell } from "@/components/auth-shell";
import { LoginForm } from "@/components/auth-forms";

export const metadata: Metadata = { title: "Masuk" };

export default function LoginPage() {
  return (
    <AuthShell title="Masuk" subtitle="Lanjutkan memantau laporanmu.">
      <LoginForm />
    </AuthShell>
  );
}
