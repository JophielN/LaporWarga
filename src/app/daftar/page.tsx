import type { Metadata } from "next";
import { AuthShell } from "@/components/auth-shell";
import { SignupForm } from "@/components/auth-forms";

export const metadata: Metadata = { title: "Daftar" };

export default function SignupPage() {
  return (
    <AuthShell title="Buat akun warga" subtitle="Gratis, dan hanya butuh satu menit.">
      <SignupForm />
    </AuthShell>
  );
}
