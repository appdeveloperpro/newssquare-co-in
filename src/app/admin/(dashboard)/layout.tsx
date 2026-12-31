import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AdminShell } from "../components/AdminShell";
import { getCurrentDashboardUser } from "../../lib/admin-auth";

export const metadata: Metadata = {
  robots: { index: false, follow: false, noarchive: true },
};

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
