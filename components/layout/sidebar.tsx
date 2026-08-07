"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { 
  LayoutDashboard, 
  FolderKanban, 
  FileText, 
  IndianRupee, 
  ShieldCheck, 
  BarChart3, 
  MessageSquare,
  Users
} from "lucide-react";

interface SidebarProps {
  userRole?: string;
}

export function Sidebar({ userRole = "CONTRACTOR" }: SidebarProps) {
  const pathname = usePathname();

  const navigation = [
    { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard, roles: ["ALL"] },
    { name: "Projects", href: "/projects", icon: FolderKanban, roles: ["ALL"] },
    { name: "Milestones", href: "/milestones", icon: ShieldCheck, roles: ["NODAL_OFFICER", "SITE_ENGINEER", "CONTRACTOR", "ADMIN"] },
    { name: "Payments & Financials", href: "/payments", icon: IndianRupee, roles: ["FINANCE_OFFICER", "NODAL_OFFICER", "MANAGEMENT", "ADMIN"] },
    { name: "Documents", href: "/documents", icon: FileText, roles: ["ALL"] },
    { name: "Communications", href: "/communications", icon: MessageSquare, roles: ["ALL"] },
    { name: "Historical Analytics", href: "/analytics", icon: BarChart3, roles: ["MANAGEMENT", "NODAL_OFFICER", "ADMIN"] },
    { name: "User & Master Mgmt", href: "/admin", icon: Users, roles: ["ADMIN"] },
  ];

  const filteredNav = navigation.filter(
    (item) => item.roles.includes("ALL") || item.roles.includes(userRole as string)
  );

  return (
    <aside className="w-64 h-screen sticky top-0 bg-[#1c1e54] text-white flex flex-col border-r border-[#273951] shrink-0 z-30">
      <div className="p-6 border-b border-[#273951] flex items-center justify-between shrink-0">
        <Link href="/dashboard" className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-[#533afd] flex items-center justify-center font-bold text-white text-sm">
            JK
          </div>
          <div>
            <h1 className="font-semibold tracking-tight text-white text-sm leading-none">JKSPDC Tracker</h1>
            <span className="text-[10px] text-[#a8c3de] tracking-wider uppercase font-medium">Enterprise Monitoring</span>
          </div>
        </Link>
      </div>

      <nav className="flex-1 px-4 py-6 space-y-1 overflow-y-auto">
        {filteredNav.map((item) => {
          const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
          const Icon = item.icon;
          return (
            <Link
              key={item.name}
              href={item.href}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-full text-sm font-light transition-all ${
                isActive
                  ? "bg-[#533afd] text-white font-normal shadow-sm"
                  : "text-[#a8c3de] hover:bg-[#273951] hover:text-white"
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.name}</span>
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-[#273951] bg-[#0d253d]/80 shrink-0">
        <div className="flex items-center gap-3 px-2">
          <div className="w-8 h-8 rounded-full bg-[#533afd]/30 border border-[#533afd] flex items-center justify-center text-xs font-semibold text-white">
            {userRole.substring(0, 2)}
          </div>
          <div className="overflow-hidden">
            <p className="text-xs font-medium text-white truncate">{userRole.replace("_", " ")}</p>
            <p className="text-[10px] text-[#64748d]">JKSPDC Portal</p>
          </div>
        </div>
      </div>
    </aside>
  );
}
