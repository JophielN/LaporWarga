import { requireUser } from "@/lib/dal";
import { ADMIN_TABLES, getTableCounts } from "@/lib/admin-tables";
import { AdminSidebarNav, type NavGroup } from "@/components/admin-sidebar-nav";

/** Sidebar navigasi panel admin (server): ambil jumlah data lalu serahkan ke menu. */
export async function AdminSidebar() {
  // Layout dirender berdampingan dengan halaman, jadi cek peran di sini juga.
  const user = await requireUser("admin");
  const counts = await getTableCounts();

  const groups: NavGroup[] = [
    {
      items: [
        { href: "/admin", label: "Dashboard" },
        { href: "/admin/statistik", label: "Statistik" },
        { href: "/petugas", label: "Antrian laporan", count: counts.reports },
      ],
    },
    {
      title: "Kelola",
      items: [
        { href: "/admin/pengguna", label: "Pengguna", count: counts.users },
        { href: "/admin/kategori", label: "Kategori", count: counts.categories },
        { href: "/admin/wilayah", label: "Wilayah", count: counts.areas },
      ],
    },
    {
      title: "Data",
      collapsible: true,
      items: ADMIN_TABLES.map((t) => ({ href: `/admin/data/${t.slug}`, label: t.label, hint: t.slug, count: counts[t.slug] })),
    },
  ];

  return <AdminSidebarNav groups={groups} userName={user.name} />;
}
