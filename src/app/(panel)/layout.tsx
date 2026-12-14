import { getCurrentUser } from "@/lib/dal";
import { AdminShell } from "@/components/admin-shell";

// Layout bersama /admin/* dan /petugas (route group, tidak memengaruhi URL).
// Karena satu layout, sidebar admin tidak dibuat ulang saat pindah antar-menu, jadi animasi masuknya
// hanya main saat datang dari halaman lain (mis. Laporan publik → Dashboard).
// Admin melihat sidebar; petugas melihat halaman antrian biasa. Akses tetap dicek di tiap page.tsx.
export default async function PanelLayout({ children }: LayoutProps<"/">) {
  const user = await getCurrentUser();
  if (user?.role === "admin") return <AdminShell>{children}</AdminShell>;
  return children;
}
