"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import { 
  LayoutDashboard, 
  FolderKanban, 
  FileText, 
  IndianRupee, 
  ShieldCheck, 
  BarChart3, 
  MessageSquare,
  Settings,
  Loader2,
} from "lucide-react";

interface SidebarProps {
  userRole?: string;
}

export function Sidebar({ userRole = "CONTRACTOR" }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [navigatingHref, setNavigatingHref] = useState<string | null>(null);

  useEffect(() => {
    setNavigatingHref(null);
  }, [pathname]);

  const navigation = [
    { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard, roles: ["ALL"] },
    { name: "Projects", href: "/projects", icon: FolderKanban, roles: ["ALL"] },
    { name: "Milestones", href: "/milestones", icon: ShieldCheck, roles: ["NODAL_OFFICER", "SITE_ENGINEER", "CONTRACTOR", "ADMIN"] },
    { name: "Payments & Financials", href: "/payments", icon: IndianRupee, roles: ["FINANCE_OFFICER", "NODAL_OFFICER", "MANAGEMENT", "ADMIN"] },
    { name: "Documents", href: "/documents", icon: FileText, roles: ["ALL"] },
    { name: "Communications", href: "/communications", icon: MessageSquare, roles: ["ALL"] },
    { name: "Historical Analytics", href: "/analytics", icon: BarChart3, roles: ["MANAGEMENT", "NODAL_OFFICER", "ADMIN"] },
    { name: "Administration & Governance", href: "/admin", icon: Settings, roles: ["ADMIN", "MANAGEMENT", "NODAL_OFFICER"] },
  ];

  const isDefaultSystemRole = [
    "ADMIN",
    "NODAL_OFFICER",
    "SITE_ENGINEER",
    "FINANCE_OFFICER",
    "CONTRACTOR",
    "MANAGEMENT",
  ].includes(userRole);

  const filteredNav = navigation.filter((item) => {
    if (item.roles.includes("ALL")) return true;
    if (item.roles.includes(userRole)) return true;
    // For custom roles created by administrator: permit operational tabs except system administration
    if (!isDefaultSystemRole) {
      if (item.href === "/admin") {
        return userRole.toUpperCase().includes("ADMIN");
      }
      return true;
    }
    return false;
  });

  return (
    <aside className="w-64 h-screen sticky top-0 bg-[#f0fdf4] flex flex-col border-r border-emerald-200/80 shrink-0 z-30 font-sans">
      <div className="p-4 border-b border-emerald-200/70 flex items-center justify-between shrink-0 bg-white/40">
        <Link href="/dashboard" className="flex items-center gap-3 w-full">
          <div className="h-10 w-12 rounded-xl bg-white border border-emerald-200/80 flex items-center justify-center p-1 shadow-xs shrink-0 overflow-hidden">
            <img
              src="/jkspdc-logo.png"
              alt="JKSPDC Official Logo"
              className="w-full h-full object-contain"
            />
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="font-bold tracking-tight text-emerald-950 text-xs leading-tight truncate">
              JKSPDC Tracker
            </h1>
            <span className="text-[9px] text-emerald-700 tracking-wider font-semibold block truncate">
              A Govt. of J&K PSU
            </span>
          </div>
        </Link>
      </div>

      <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
        {filteredNav.map((item) => {
          const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
          const isPending = navigatingHref === item.href && !isActive;
          const Icon = item.icon;
          return (
            <Link
              key={item.name}
              href={item.href}
              onClick={() => {
                if (!isActive) {
                  setNavigatingHref(item.href);
                }
              }}
              className={`flex items-center gap-3 px-3 py-2 rounded-xl text-xs transition-all ${
                isActive
                  ? "bg-emerald-700 text-white font-semibold shadow-xs"
                  : isPending
                  ? "bg-emerald-100 text-emerald-950 font-semibold shadow-xs ring-1 ring-emerald-300"
                  : "text-emerald-900/80 hover:bg-emerald-100/70 hover:text-emerald-950 font-medium"
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${isActive ? "text-white" : "text-emerald-700"}`} />
              <span className="truncate flex-1">{item.name}</span>
              {isPending && (
                <Loader2 className="w-3 h-3 text-emerald-700 animate-spin shrink-0" />
              )}
            </Link>
          );
        })}
      </nav>

      <div className="p-3.5 border-t border-emerald-200/70 bg-emerald-100/40 shrink-0">
        <div className="flex items-center gap-2.5 px-1.5">
          <div suppressHydrationWarning className="w-8 h-8 rounded-full bg-emerald-700 flex items-center justify-center text-xs font-bold text-white shadow-xs shrink-0">
            {userRole.substring(0, 2)}
          </div>
          <div className="overflow-hidden">
            <p suppressHydrationWarning className="text-xs font-semibold text-emerald-950 truncate">{userRole.replace("_", " ")}</p>
            <p className="text-[10px] text-emerald-700 font-medium">JKSPDC Portal</p>
          </div>
        </div>
      </div>
    </aside>
  );
}
