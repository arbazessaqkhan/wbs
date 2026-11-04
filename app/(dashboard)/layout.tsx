import { cookies } from "next/headers";
import { DashboardClientLayout } from "@/components/layout/dashboard-client-layout";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies();
  const initialRole = cookieStore.get("demo_role")?.value || "NODAL_OFFICER";
  const initialName = cookieStore.get("demo_name")?.value || "Er. Ramesh Kumar";
  const initialUserId = cookieStore.get("demo_user_id")?.value || "";

  return (
    <DashboardClientLayout initialRole={initialRole} initialName={initialName} initialUserId={initialUserId}>
      {children}
    </DashboardClientLayout>
  );
}
