"use client";

import { useState } from "react";
import { Users, Shield, Plus, Key } from "lucide-react";

export default function AdminPage() {
  const [users] = useState([
    { id: "1", name: "Er. Ramesh Kumar", email: "nodal.officer@jkspdc.in", role: "NODAL_OFFICER" },
    { id: "2", name: "HydroTech Engineering", email: "contractor@hydrotech.in", role: "CONTRACTOR" },
    { id: "3", name: "Er. Altaf Hussain", email: "site.eng@jkspdc.in", role: "SITE_ENGINEER" },
    { id: "4", name: "Sunil Sharma", email: "finance@jkspdc.in", role: "FINANCE_OFFICER" },
    { id: "5", name: "Managing Director", email: "md@jkspdc.in", role: "MANAGEMENT" },
  ]);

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

      <div className="bg-white border border-[#e3e8ee] rounded-xl overflow-hidden shadow-xs">
        <div className="p-4 border-b border-[#e3e8ee] bg-[#f6f9fc] flex items-center justify-between">
          <span className="text-xs font-semibold text-[#0d253d] flex items-center gap-2">
            <Users className="w-4 h-4 text-[#533afd]" /> Registered User Accounts ({users.length})
          </span>
        </div>

        <table className="w-full text-left text-xs">
          <thead className="bg-[#f6f9fc] text-[#64748d] font-medium border-b border-[#e3e8ee]">
            <tr>
              <th className="p-3">User Name</th>
              <th className="p-3">Email Address</th>
              <th className="p-3">Assigned System Role</th>
              <th className="p-3">Access Level</th>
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
                  {user.role === "NODAL_OFFICER" && "Technical & Baseline Approval Authority"}
                  {user.role === "CONTRACTOR" && "Execution & Document Submissions"}
                  {user.role === "SITE_ENGINEER" && "Field Inspection & Site Verification"}
                  {user.role === "FINANCE_OFFICER" && "Milestone Payment Release Engine"}
                  {user.role === "MANAGEMENT" && "Strategic Review & Executive Dashboards"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
