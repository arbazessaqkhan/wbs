"use client";

import { useEffect, useState } from "react";
import { UserCreateModal } from "@/components/admin/user-create-modal";
import { Users, Shield } from "lucide-react";

export default function AdminPage() {
  const [users, setUsers] = useState<any[]>([]);

  const fetchUsers = async () => {
    try {
      const res = await fetch("/api/users");
      if (res.ok) {
        const data = await res.json();
        setUsers(data);
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-light text-[#0d253d]">
            System Administrator <span className="font-semibold text-[#533afd]">Master Control</span>
          </h1>
          <p className="text-xs text-[#64748d]">User account creation, role-based access control (RBAC), and project allocation</p>
        </div>
      </div>

      <UserCreateModal onSuccess={fetchUsers} />

      <div className="bg-white border border-[#e3e8ee] rounded-xl overflow-hidden shadow-xs">
        <div className="p-4 border-b border-[#e3e8ee] bg-[#f6f9fc] flex items-center justify-between">
          <span className="text-xs font-semibold text-[#0d253d] flex items-center gap-2">
            <Users className="w-4 h-4 text-[#533afd]" /> Registered User Accounts ({users.length})
          </span>
        </div>

        {users.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#64748d]">
            No user accounts registered yet. Use the form above to create user accounts.
          </div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="bg-[#f6f9fc] text-[#64748d] font-medium border-b border-[#e3e8ee]">
              <tr>
                <th className="p-3">User Name</th>
                <th className="p-3">Email Address</th>
                <th className="p-3">Assigned System Role</th>
                <th className="p-3">Access Level & Role Description</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e3e8ee]">
              {users.map((user) => (
                <tr key={user.id} className="hover:bg-[#f6f9fc]/50 transition-colors">
                  <td className="p-3 font-semibold text-[#0d253d]">{user.name}</td>
                  <td className="p-3 font-mono text-[#64748d]">{user.email}</td>
                  <td className="p-3">
                    <span className="text-[10px] bg-[#b9b9f9] text-[#4434d4] px-2.5 py-0.5 rounded-full font-bold">
                      {user.role}
                    </span>
                  </td>
                  <td className="p-3 text-[#64748d]">
                    {user.role === "NODAL_OFFICER" && "Technical & WBS Baseline Approval Authority"}
                    {user.role === "CONTRACTOR" && "Execution & WBS Progress Entry"}
                    {user.role === "SITE_ENGINEER" && "Field Inspection & Site Verification"}
                    {user.role === "FINANCE_OFFICER" && "Milestone Payment Release Engine"}
                    {user.role === "MANAGEMENT" && "Strategic Review & Executive Dashboards (Read-Only)"}
                    {user.role === "ADMIN" && "Master System Control & User Management"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
