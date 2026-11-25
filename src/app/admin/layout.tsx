import { AdminNav } from "@/components/admin-nav";

// Setiap halaman admin tetap memanggil requireUser("admin") sendiri.
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="mx-auto max-w-6xl px-4 pt-6">
      <AdminNav />
      {children}
    </div>
  );
}
