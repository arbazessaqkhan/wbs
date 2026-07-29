"use client";

import { useState } from "react";
import { UserPlus, Shield } from "lucide-react";

interface UserCreateModalProps {
  onSuccess?: () => void;
}

export function UserCreateModal({ onSuccess }: UserCreateModalProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("CONTRACTOR");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, role }),
      });

      if (res.ok) {
        alert(`User account '${name}' created successfully with role ${role}!`);
        setName("");
        setEmail("");
        if (onSuccess) onSuccess();
      } else {
        const data = await res.json();
        alert(data.error || "Failed to create user account");
      }
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white border border-[#e3e8ee] rounded-xl p-6 shadow-xs space-y-4">
      <div>
        <span className="text-[10px] text-[#533afd] uppercase font-bold tracking-wider">Admin Master Data Action</span>
        <h3 className="text-sm font-semibold text-[#0d253d]">Create New System User Account & Allocate Role</h3>
        <p className="text-xs text-[#64748d]">Assign exact role authority across system workflows</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#64748d] mb-1">Full Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Er. Tariq Ahmad"
              className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#64748d] mb-1">Official Email Address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="tariq.ahmad@jkspdc.in"
              className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#64748d] mb-1">Assigned System Role Authority</label>
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
          >
            <option value="NODAL_OFFICER">Nodal Officer (Technical & WBS Gatekeeper)</option>
            <option value="CONTRACTOR">Contractor (Submissions & Progress Entry)</option>
            <option value="SITE_ENGINEER">Site Engineer (Physical Ground Inspection)</option>
            <option value="FINANCE_OFFICER">Finance Officer (Payment Release Engine)</option>
            <option value="MANAGEMENT">Management (MD Strategic Reviewer - Read-Only)</option>
            <option value="ADMIN">System Administrator (Master Control)</option>
          </select>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={loading}
            className="bg-[#533afd] text-white text-xs font-semibold px-6 py-2 rounded-full hover:bg-[#4434d4] transition-all flex items-center gap-2"
          >
            <UserPlus className="w-3.5 h-3.5" />
            {loading ? "Creating User..." : "Create Account & Allocate Role"}
          </button>
        </div>
      </form>
    </div>
  );
}
