import { redirect } from "next/navigation";
import { requireUser } from "@/lib/dal";
import { homeForRole } from "@/lib/session";

export default async function DashboardRedirect() {
  const user = await requireUser();
  redirect(homeForRole(user.role));
}
