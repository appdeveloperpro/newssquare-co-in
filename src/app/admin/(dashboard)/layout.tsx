import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AdminShell } from "../components/AdminShell";
import { getCurrentDashboardUser } from "../../lib/admin-auth";

export const instant = false;

export default async function DashboardLayout({
  children,
}: LayoutProps<"/admin">) {
  await connection();
  const user = await getCurrentDashboardUser();
  if (!user) {
    redirect("/admin/login");
  }
  return <AdminShell user={user}>{children}</AdminShell>;
}
