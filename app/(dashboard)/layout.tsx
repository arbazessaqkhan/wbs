import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/session";
import { DashboardClientLayout } from "@/components/layout/dashboard-client-layout";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();

  if (!user) {
    redirect("/login");
  }

  return (
    <DashboardClientLayout initialRole={user.role} initialName={user.name} initialUserId={user.id}>
      {children}
    </DashboardClientLayout>
  );
}
