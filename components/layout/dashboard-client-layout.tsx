"use client";

import { useSession } from "@/lib/auth-client";
import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
import { useEffect, useState } from "react";

export function DashboardClientLayout({
  children,
  initialRole,
  initialName,
  initialUserId,
}: {
  children: React.ReactNode;
  initialRole: string;
  initialName: string;
  initialUserId?: string;
}) {
  const { data: session } = useSession();
  const [userRole, setUserRole] = useState(initialRole);
  const [userName, setUserName] = useState(initialName);
  const [userId, setUserId] = useState(initialUserId || "");

  useEffect(() => {
    // Sync dynamic role changes from cookies or session
    const cookies = document.cookie.split(";").reduce((acc: any, cookie) => {
      const [key, val] = cookie.trim().split("=");
      if (key && val) acc[key] = decodeURIComponent(val);
      return acc;
    }, {});

    const activeRole = cookies.demo_role || (session?.user as any)?.role || initialRole;
    const activeName = cookies.demo_name || session?.user?.name || initialName;
    const activeUserId = cookies.demo_user_id || session?.user?.id || initialUserId || "";

    if (activeRole !== userRole) setUserRole(activeRole);
    if (activeName !== userName) setUserName(activeName);
    if (activeUserId !== userId) setUserId(activeUserId);
  }, [session, initialRole, initialName, initialUserId, userRole, userName, userId]);

  return (
    <div className="flex min-h-screen bg-[#f6f9fc]">
      <Sidebar userRole={userRole} />
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar userName={userName} userRole={userRole} userId={userId} />
        <main className="flex-1 p-8 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}
