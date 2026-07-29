"use client";

import { useSession } from "@/lib/auth-client";
import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
import { useEffect, useState } from "react";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { data: session } = useSession();
  const [userRole, setUserRole] = useState("NODAL_OFFICER");
  const [userName, setUserName] = useState("Officer");

  useEffect(() => {
    // Read demo cookies if set
    const cookies = document.cookie.split(";").reduce((acc: any, cookie) => {
      const [key, val] = cookie.trim().split("=");
      if (key && val) acc[key] = decodeURIComponent(val);
      return acc;
    }, {});

    const activeRole = cookies.demo_role || (session?.user as any)?.role || "NODAL_OFFICER";
    const activeName = cookies.demo_name || session?.user?.name || "Er. Ramesh Kumar";

    setUserRole(activeRole);
    setUserName(activeName);
  }, [session]);

  return (
    <div className="flex min-h-screen bg-[#f6f9fc]">
      <Sidebar userRole={userRole} />
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar userName={userName} userRole={userRole} />
        <main className="flex-1 p-8 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}
