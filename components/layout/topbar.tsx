"use client";

import { Bell, LogOut, Search, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

interface TopbarProps {
  userName?: string;
  userRole?: string;
  userId?: string;
}

export function Topbar({ userName = "User", userRole = "NODAL_OFFICER", userId }: TopbarProps) {
  const router = useRouter();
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

  return (
    <header className="h-16 bg-white border-b border-[#e3e8ee] px-8 flex items-center justify-between sticky top-0 z-10 shadow-xs">
      <div className="flex items-center gap-4 w-80">
        <div className="relative w-full">
          <Search className="w-4 h-4 text-[#64748d] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search projects, LOA, milestones..."
            className="w-full bg-[#f6f9fc] border border-[#e3e8ee] rounded-full pl-9 pr-4 py-1.5 text-xs text-[#0d253d] focus:outline-none focus:border-emerald-700"
          />
        </div>
      </div>

      <div className="flex items-center gap-4">
        {/* Verified Session Indicator */}
        <div className="flex items-center gap-1.5 bg-emerald-50 border border-emerald-200 rounded-full px-3 py-1 text-emerald-800 text-[11px] font-medium shadow-xs">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
          <span>Authenticated Session</span>
        </div>

        <button className="p-2 rounded-full hover:bg-[#f6f9fc] text-[#64748d] relative">
          <Bell className="w-4 h-4" />
          <span className="w-2 h-2 rounded-full bg-[#ea2261] absolute top-1.5 right-1.5"></span>
        </button>

        <div className="h-4 w-px bg-[#e3e8ee]" />

        <div className="flex items-center gap-3">
          <div className="text-right">
            <p className="text-xs font-medium text-[#0d253d]">{userName}</p>
            <span className="text-[10px] bg-emerald-50 text-emerald-800 px-2 py-0.5 rounded-full font-bold border border-emerald-200">
              {userRole.replace(/_/g, " ")}
            </span>
          </div>
          <button
            onClick={handleLogout}
            disabled={loggingOut}
            title="Sign Out"
            className="p-2 rounded-full text-[#64748d] hover:bg-[#ea2261]/10 hover:text-[#ea2261] transition-colors cursor-pointer disabled:opacity-50"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
