"use client";

import { Bell, LogOut, Search, UserCheck, RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import { Select } from "@/components/ui/select";

interface TopbarProps {
  userName?: string;
  userRole?: string;
  userId?: string;
}

interface UserOption {
  id: string;
  name: string;
  email: string;
  role: string;
  department?: string | null;
  designation?: string | null;
  userType?: string | null;
  company?: { name: string; code: string } | null;
}

export function Topbar({ userName = "User", userRole = "NODAL_OFFICER", userId }: TopbarProps) {
  const router = useRouter();
  const [switching, setSwitching] = useState(false);
  const [availableUsers, setAvailableUsers] = useState<UserOption[]>([]);
  const [activeUserId, setActiveUserId] = useState<string>(userId || "");

  // Always keep activeUserId in sync when userId prop updates
  useEffect(() => {
    if (userId) {
      setActiveUserId(userId);
    }
  }, [userId]);

  useEffect(() => {
    async function fetchUsers() {
      try {
        const res = await fetch("/api/users");
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data)) {
            setAvailableUsers(data);
            
            // Priority 1: Match by exact user ID (from prop or cookie)
            const targetId = userId || activeUserId;
            let matched = targetId ? data.find((u) => u.id === targetId) : null;

            // Priority 2: Match by exact name and role
            if (!matched && userName) {
              matched = data.find(
                (u) => u.name.toLowerCase() === userName.toLowerCase() && u.role === userRole
              );
            }

            // Priority 3: Fallback match by role only if no specific user matched
            if (!matched && userRole) {
              matched = data.find((u) => u.role === userRole);
            }

            if (matched) {
              setActiveUserId(matched.id);
            }
          }
        }
      } catch (err) {
        console.error("Failed to load users in Topbar", err);
      }
    }
    fetchUsers();
  }, [userId, userName, userRole]);

  const handleLogout = () => {
    document.cookie = "demo_role=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
    document.cookie = "demo_name=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
    document.cookie = "demo_user_id=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
    window.location.href = "/login";
  };

  const handleSwitchUser = async (newUserId: string) => {
    if (!newUserId || newUserId === activeUserId) return;
    setActiveUserId(newUserId);
    setSwitching(true);
    try {
      const res = await fetch("/api/demo-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: newUserId }),
      });
      if (res.ok) {
        window.location.reload();
      } else {
        const err = await res.json();
        alert("Switch user failed: " + (err.error || "Unknown error"));
      }
    } catch (err: any) {
      alert("Error switching user: " + err.message);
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
            className="w-full bg-[#f6f9fc] border border-[#e3e8ee] rounded-full pl-9 pr-4 py-1.5 text-xs text-[#0d253d] focus:outline-none focus:border-emerald-700"
          />
        </div>
      </div>

      <div className="flex items-center gap-4">
        {/* User / Role Testing Switcher Dropdown (Displays all users from database) */}
        <div className="flex items-center gap-1.5 bg-[#f6f9fc] border border-[#a8c3de] rounded-full px-3 py-1 shadow-xs">
          <UserCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
          <span className="text-[10px] text-[#64748d] font-bold uppercase tracking-wider shrink-0">
            Test As User:
          </span>
          <Select
            value={activeUserId}
            disabled={switching}
            onChange={(e) => handleSwitchUser(e.target.value)}
            className="w-auto inline-block min-w-[260px]"
            triggerClassName="bg-transparent border-none rounded-full px-2 py-0.5 text-xs font-semibold text-[#0d253d] hover:bg-slate-100/60 focus:ring-0 shadow-none cursor-pointer"
            dropdownClassName="w-80 max-h-96"
          >
            {availableUsers.length > 0 ? (
              availableUsers.map((u) => {
                const orgLabel = u.company?.name || u.department || u.designation || "JKSPDC";
                const roleLabel = u.role.replace(/_/g, " ");
                return (
                  <option key={u.id} value={u.id}>
                    {u.name} — {roleLabel} ({orgLabel})
                  </option>
                );
              })
            ) : (
              <option value="">{userName} ({userRole.replace(/_/g, " ")})</option>
            )}
          </Select>
          {switching && <RefreshCw className="w-3 h-3 text-emerald-700 animate-spin shrink-0" />}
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
              {userRole.replace("_", " ")}
            </span>
          </div>
          <button
            onClick={handleLogout}
            title="Sign Out"
            className="p-2 rounded-full text-[#64748d] hover:bg-[#ea2261]/10 hover:text-[#ea2261] transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
