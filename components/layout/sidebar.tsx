"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect } from "react";
import { 
  LayoutDashboard, 
  FolderKanban,
  Briefcase, 
  FileText, 
  IndianRupee, 
  ShieldCheck, 
  BarChart3, 
  MessageSquare,
  Settings,
  Building2,
  ChevronsLeft,
  ChevronsRight,
  Loader2,
  LogOut,
  X,
} from "lucide-react";

interface SidebarProps {
  userRole?: string;
  isMobileOpen?: boolean;
  onCloseMobile?: () => void;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
}

export function Sidebar({
  userRole = "CONTRACTOR",
  isMobileOpen = false,
  onCloseMobile,
  isCollapsed = false,
  onToggleCollapse,
}: SidebarProps) {
  const pathname = usePathname();
  const [navigatingHref, setNavigatingHref] = useState<string | null>(null);

  useEffect(() => {
    setNavigatingHref(null);
    onCloseMobile?.();
  }, [pathname]);

  // Handle escape key to close mobile drawer
  useEffect(() => {
    if (!isMobileOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onCloseMobile?.();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isMobileOpen, onCloseMobile]);

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/sign-out", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
    } catch (_) {}
    document.cookie = "better-auth.session_token=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
    document.cookie = "demo_role=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
    document.cookie = "demo_name=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
    document.cookie = "demo_user_id=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
    window.location.href = "/login";
  };

  // Standardized institutional lifecycle sequence per Section 3
  const navigation = [
    { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard, roles: ["ALL"] },
    { name: "Works Register", href: "/works", icon: Briefcase, roles: ["ALL"] },
    { name: "Procurement & Tenders", href: "/tenders", icon: FileText, roles: ["ALL"] },
    { name: "Awarded Packages", href: "/projects", icon: FolderKanban, roles: ["ALL"] },
    { name: "Execution & Milestones", href: "/milestones", icon: ShieldCheck, roles: ["NODAL_OFFICER", "SITE_ENGINEER", "CONTRACTOR", "ADMIN"] },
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
    if (!isDefaultSystemRole) {
      if (item.href === "/admin") {
        return userRole.toUpperCase().includes("ADMIN");
      }
      return true;
    }
    return false;
  });

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white font-sans">
      {/* Brand Header */}
      <div className={`h-16 border-b border-slate-100 flex items-center justify-between shrink-0 ${isCollapsed ? "px-2.5 justify-center" : "px-4"}`}>
        <Link href="/dashboard" className="flex items-center gap-3 min-w-0" title="JKSPDC Portal">
          <div className="h-9 w-9 rounded-xl bg-[#0077b6] flex items-center justify-center text-white shadow-sm shadow-blue-500/25 shrink-0">
            <Building2 className="w-5 h-5 text-white" />
          </div>
          {!isCollapsed && (
            <div className="min-w-0">
              <h1 className="font-bold tracking-tight text-slate-900 text-sm leading-tight">
                JKSPDC
              </h1>
              <span className="text-[10px] text-slate-400 font-medium block truncate">
                Works & Contracts CMS
              </span>
            </div>
          )}
        </Link>

        {/* Collapse toggle (Desktop only) */}
        {!isCollapsed && onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Collapse Sidebar"
            title="Collapse Sidebar"
            className="hidden lg:flex p-1.5 rounded-lg border border-slate-200 text-slate-400 hover:text-slate-600 hover:bg-slate-50 transition-colors"
          >
            <ChevronsLeft className="w-3.5 h-3.5" />
          </button>
        )}

        {/* Mobile close button */}
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close Mobile Navigation"
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Expand button when collapsed on desktop */}
      {isCollapsed && onToggleCollapse && (
        <div className="hidden lg:flex justify-center py-2 border-b border-slate-100">
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Expand Sidebar"
            title="Expand Sidebar"
            className="p-1.5 rounded-lg border border-slate-200 text-slate-400 hover:text-[#0077b6] hover:bg-sky-50 transition-colors"
          >
            <ChevronsRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Navigation Menu */}
      <div className="flex-1 px-3 py-4 space-y-4 overflow-y-auto">
        <div>
          {!isCollapsed && (
            <p className="text-[10px] font-bold text-slate-400 tracking-wider px-3 pb-2 uppercase">
              Navigation
            </p>
          )}
          <nav className="space-y-1" aria-label="Main Navigation">
            {filteredNav.map((item) => {
              const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
              const isPending = navigatingHref === item.href && !isActive;
              const Icon = item.icon;
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  title={item.name}
                  aria-label={item.name}
                  onClick={() => {
                    if (!isActive) {
                      setNavigatingHref(item.href);
                    }
                    onCloseMobile?.();
                  }}
                  className={`flex items-center gap-3 rounded-xl text-xs transition-all ${
                    isCollapsed ? "justify-center p-2.5" : "px-3.5 py-2.5"
                  } ${
                    isActive
                      ? "bg-[#0077b6] text-white font-semibold shadow-sm shadow-blue-500/25"
                      : isPending
                      ? "bg-sky-50 text-[#0077b6] font-semibold ring-1 ring-sky-200"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900 font-medium"
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? "text-white" : "text-slate-400 group-hover:text-slate-600"}`} />
                  {!isCollapsed && <span className="truncate flex-1">{item.name}</span>}
                  {!isCollapsed && isPending && (
                    <Loader2 className="w-3.5 h-3.5 text-[#0077b6] animate-spin shrink-0" />
                  )}
                </Link>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Bottom User Profile Section */}
      <div className="p-3 border-t border-slate-100 bg-slate-50/50 shrink-0">
        <div className={`flex items-center ${isCollapsed ? "justify-center" : "justify-between px-1"}`}>
          <div className="flex items-center gap-2.5 min-w-0" title={userRole.replace(/_/g, " ")}>
            <div suppressHydrationWarning className="w-8 h-8 rounded-full bg-[#0077b6] flex items-center justify-center text-xs font-bold text-white shadow-xs shrink-0">
              {userRole.substring(0, 1)}
            </div>
            {!isCollapsed && (
              <div className="overflow-hidden min-w-0">
                <p suppressHydrationWarning className="text-xs font-semibold text-slate-900 truncate">
                  {userRole.replace(/_/g, " ")}
                </p>
                <p className="text-[10px] text-slate-400 truncate">Authenticated</p>
              </div>
            )}
          </div>
          {!isCollapsed && (
            <button
              onClick={handleLogout}
              title="Sign Out"
              aria-label="Sign Out"
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* 1. Desktop Persistent Sidebar (at or above 1024px) */}
      <aside
        className={`hidden lg:flex flex-col h-screen sticky top-0 bg-white border-r border-slate-200/80 shrink-0 z-30 transition-all duration-200 ease-in-out ${
          isCollapsed ? "w-16" : "w-64"
        }`}
      >
        {sidebarContent}
      </aside>

      {/* 2. Mobile / Tablet Slide-over Drawer (below 1024px) */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Mobile Navigation Drawer">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity duration-200"
            onClick={onCloseMobile}
            aria-hidden="true"
          />

          {/* Drawer Panel */}
          <div className="fixed inset-y-0 left-0 w-72 max-w-[85vw] bg-white shadow-2xl z-50 animate-in slide-in-from-left duration-200">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
}
export default Sidebar;
