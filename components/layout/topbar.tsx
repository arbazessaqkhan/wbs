"use client";

import { Bell, LogOut, Search, Shield, RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

interface TopbarProps {
  userName?: string;
  userRole?: string;
}

export function Topbar({ userName = "User", userRole = "NODAL_OFFICER" }: TopbarProps) {
  const router = useRouter();
  const [switching, setSwitching] = useState(false);

  const handleLogout = () => {
    document.cookie = "demo_role=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
    document.cookie = "demo_name=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
    window.location.href = "/login";
  };

  const handleSwitchRole = async (newRole: string) => {
    setSwitching(true);
    try {
      const res = await fetch("/api/auth/demo-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: newRole }),
      });
      if (res.ok) {
        window.location.reload();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSwitching(false);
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
            className="w-full bg-[#f6f9fc] border border-[#e3e8ee] rounded-full pl-9 pr-4 py-1.5 text-xs text-[#0d253d] focus:outline-none focus:border-[#533afd]"
          />
        </div>
      </div>

      <div className="flex items-center gap-4">
        {/* Instant Role Switcher Dropdown */}
        <div className="flex items-center gap-2 bg-[#f6f9fc] border border-[#a8c3de] rounded-full px-3 py-1">
          <Shield className="w-3.5 h-3.5 text-[#533afd]" />
          <span className="text-[10px] text-[#64748d] font-semibold uppercase">Switch Role:</span>
          <select
            value={userRole}
            disabled={switching}
            onChange={(e) => handleSwitchRole(e.target.value)}
            className="bg-transparent text-xs font-semibold text-[#0d253d] border-none focus:outline-none cursor-pointer"
          >
            <option value="ADMIN">ADMIN (System Administrator)</option>
            <option value="NODAL_OFFICER">NODAL_OFFICER (Project Owner)</option>
            <option value="CONTRACTOR">CONTRACTOR (Execution Team)</option>
            <option value="SITE_ENGINEER">SITE_ENGINEER (Field Verification)</option>
            <option value="FINANCE_OFFICER">FINANCE_OFFICER (Payment Release)</option>
            <option value="MANAGEMENT">MANAGEMENT (MD Strategic Review)</option>
          </select>
          {switching && <RefreshCw className="w-3 h-3 text-[#533afd] animate-spin" />}
        </div>

        <button className="p-2 rounded-full hover:bg-[#f6f9fc] text-[#64748d] relative">
          <Bell className="w-4 h-4" />
          <span className="w-2 h-2 rounded-full bg-[#ea2261] absolute top-1.5 right-1.5"></span>
        </button>

        <div className="h-4 w-px bg-[#e3e8ee]" />

        <div className="flex items-center gap-3">
          <div className="text-right">
            <p className="text-xs font-medium text-[#0d253d]">{userName}</p>
            <span className="text-[10px] bg-[#533afd]/10 text-[#533afd] px-2 py-0.5 rounded-full font-bold border border-[#533afd]/20">
              {userRole.replace("_", " ")}
            </span>
          </div>
          <button
            onClick={handleLogout}
            title="Sign Out"
            className="p-2 rounded-full text-[#64748d] hover:bg-[#ea2261]/10 hover:text-[#ea2261] transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
