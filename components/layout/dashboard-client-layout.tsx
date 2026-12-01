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
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);

  useEffect(() => {
    if (session?.user) {
      const authRole = (session.user as any).role || initialRole;
      const authName = session.user.name || initialName;
      const authUserId = session.user.id || initialUserId || "";

      if (authRole !== userRole) setUserRole(authRole);
      if (authName !== userName) setUserName(authName);
      if (authUserId !== userId) setUserId(authUserId);
    }
  }, [session, initialRole, initialName, initialUserId, userRole, userName, userId]);

  return (
    <div className="flex min-h-screen bg-[#f4f7fa] text-slate-800">
      <Sidebar
        userRole={userRole}
        isMobileOpen={isMobileMenuOpen}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
        isCollapsed={isCollapsed}
        onToggleCollapse={() => setIsCollapsed((prev) => !prev)}
      />
      <div className="flex-1 flex flex-col min-w-0 w-full">
        <Topbar
          userName={userName}
          userRole={userRole}
          userId={userId}
          onOpenMobile={() => setIsMobileMenuOpen(true)}
        />
        <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto min-w-0">
          {children}
        </main>
      </div>
    </div>
  );
}
export default DashboardClientLayout;
