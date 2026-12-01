"use client";

import { Bell, LogOut, Search, ShieldCheck, Menu } from "lucide-react";
import { useState } from "react";

interface TopbarProps {
  userName?: string;
  userRole?: string;
  userId?: string;
  onOpenMobile?: () => void;
}

export function Topbar({
  userName = "User",
  userRole = "NODAL_OFFICER",
  userId,
  onOpenMobile,
}: TopbarProps) {
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/sign-out", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
    } catch (err) {
      console.error("Sign-out error:", err);
    } finally {
      document.cookie = "better-auth.session_token=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
      document.cookie = "demo_role=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
      document.cookie = "demo_name=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
      document.cookie = "demo_user_id=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
      window.location.href = "/login";
    }
  };

  const userInitial = userName ? userName.trim().charAt(0).toUpperCase() : "U";

  return (
    <header className="h-16 bg-white border-b border-slate-200/80 px-4 sm:px-6 flex items-center justify-between sticky top-0 z-20 shadow-xs">
      {/* Left: Mobile Drawer Trigger + Search */}
      <div className="flex items-center gap-3 flex-1 max-w-xl">
        {/* Mobile Hamburger Drawer Button (< 1024px) */}
        <button
          type="button"
          onClick={onOpenMobile}
          aria-label="Open Navigation Menu"
          title="Open Navigation Menu"
          className="lg:hidden p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200/80 transition-colors"
        >
          <Menu className="w-5 h-5" />
        </button>

        {/* Centered Search Pill matching reference design */}
        <div className="relative w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            aria-label="Search projects, documents, budget"
            placeholder="Search projects, documents, budget..."
            className="w-full bg-slate-50/70 hover:bg-white border border-slate-200 rounded-xl pl-9 pr-4 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#0077b6] focus:bg-white focus:ring-2 focus:ring-[#0077b6]/10 transition-all"
          />
        </div>
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-2.5 sm:gap-3.5 shrink-0 ml-3">
        {/* Clearly Informational Institutional Portal Indicator (Non-clickable, per Section 8) */}
        <div
          role="status"
          aria-label="J&K Government Portal - Verified Institutional Environment"
          className="hidden sm:flex items-center gap-1.5 bg-slate-50 border border-slate-200/90 rounded-full px-3 py-1 text-slate-600 text-[11px] font-medium select-none cursor-default"
        >
          <ShieldCheck className="w-3.5 h-3.5 text-[#0077b6] shrink-0" />
          <span className="font-semibold text-slate-700">J&K Govt. Portal</span>
        </div>

        {/* Notification Bell with Badge */}
        <button
          type="button"
          aria-label="View notifications - 6 unread notifications"
          className="p-2 rounded-xl hover:bg-slate-100 text-slate-500 relative transition-colors"
        >
          <Bell className="w-4 h-4" />
          <span className="w-4 h-4 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center absolute -top-0.5 -right-0.5 ring-2 ring-white">
            6
          </span>
        </button>

        <div className="h-5 w-px bg-slate-200" />

        {/* User Badge matching Nexgile-ConstructIQ reference */}
        <div className="flex items-center gap-2">
          <div
            className="w-8 h-8 rounded-full bg-[#0077b6] text-white flex items-center justify-center font-bold text-xs shadow-xs"
            title={userName}
          >
            {userInitial}
          </div>
          <div className="hidden md:block text-left">
            <p className="text-xs font-semibold text-slate-900 leading-tight truncate max-w-[120px]">
              {userName}
            </p>
            <p className="text-[10px] text-slate-400 capitalize">
              {userRole.toLowerCase().replace(/_/g, " ")}
            </p>
          </div>
          <button
            onClick={handleLogout}
            disabled={loggingOut}
            title="Sign Out"
            aria-label="Sign Out"
            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer disabled:opacity-50 ml-1"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
