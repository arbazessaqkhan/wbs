"use client";

import { Bell, LogOut, Search, User as UserIcon } from "lucide-react";
import { signOut } from "@/lib/auth-client";
import { useRouter } from "next/navigation";

interface TopbarProps {
  userName?: string;
  userRole?: string;
}

export function Topbar({ userName = "User", userRole = "CONTRACTOR" }: TopbarProps) {
  const router = useRouter();

  const handleLogout = async () => {
    await signOut();
    router.push("/login");
  };

  return (
    <header className="h-16 bg-white border-b border-[#e3e8ee] px-8 flex items-center justify-between sticky top-0 z-10 shadow-xs">
      <div className="flex items-center gap-4 w-96">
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
        <button className="p-2 rounded-full hover:bg-[#f6f9fc] text-[#64748d] relative">
          <Bell className="w-4 h-4" />
          <span className="w-2 h-2 rounded-full bg-[#ea2261] absolute top-1.5 right-1.5"></span>
        </button>

        <div className="h-4 w-px bg-[#e3e8ee]" />

        <div className="flex items-center gap-3">
          <div className="text-right">
            <p className="text-xs font-medium text-[#0d253d]">{userName}</p>
            <span className="text-[10px] bg-[#b9b9f9] text-[#4434d4] px-2 py-0.5 rounded-full font-medium">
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
