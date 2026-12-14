import type { ReactNode } from "react";
import { AdminSidebar } from "@/components/admin-sidebar";

/** Kerangka panel admin: sidebar menempel di kiri, konten di sebelah kanannya. */
export function AdminShell({ children }: { children: ReactNode }) {
  return (
    <div className="lg:pl-64">
      <AdminSidebar />
      <div className="min-w-0 px-4 pt-6 lg:px-8">{children}</div>
    </div>
  );
}
