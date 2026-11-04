"use client";

import { useState } from "react";
import { UserPlus, Shield, Loader2, Lock, Eye, EyeOff, Key } from "lucide-react";
import { Select } from "@/components/ui/select";

interface UserCreateModalProps {
  onSuccess?: () => void;
}

export function UserCreateModal({ onSuccess }: UserCreateModalProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState("CONTRACTOR");
  const [loading, setLoading] = useState(false);

  const generatePassword = () => {
    const chars = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const symbols = "!@#$%&*";
    let pass = "";
    for (let i = 0; i < 7; i++) pass += chars.charAt(Math.floor(Math.random() * chars.length));
    pass += symbols.charAt(Math.floor(Math.random() * symbols.length));
    for (let i = 0; i < 3; i++) pass += Math.floor(Math.random() * 10);
    return pass;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, role }),
      });

      if (res.ok) {
        alert(`User account '${name}' created successfully with role ${role}!`);
        setName("");
        setEmail("");
        setPassword("");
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
        <span className="text-[10px] text-[#047857] uppercase font-bold tracking-wider">Admin Master Data Action</span>
        <h3 className="text-sm font-semibold text-[#0d253d]">Create New System User Account & Allocate Role</h3>
        <p className="text-xs text-[#64748d]">Assign exact role authority across system workflows</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <fieldset disabled={loading} className="space-y-4 border-0 p-0 m-0 min-w-0">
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

          {/* Password Input */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-medium text-[#64748d] flex items-center gap-1">
                <Lock className="w-3 h-3 text-[#047857]" /> Login Password <span className="text-rose-500">*</span>
              </label>
              <button
                type="button"
                onClick={() => {
                  const p = generatePassword();
                  setPassword(p);
                  setShowPassword(true);
                }}
                className="text-[11px] font-semibold text-[#047857] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Key className="w-3 h-3" /> Auto-Generate
              </button>
            </div>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter secure password or click Auto-Generate"
                className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg pl-3 pr-10 py-2 text-xs font-mono text-[#0d253d]"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748d] hover:text-[#0d253d] cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#64748d] mb-1">Assigned System Role Authority</label>
            <Select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="w-full"
              triggerClassName="bg-[#f6f9fc] border border-[#a8c3de] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
            >
              <option value="NODAL_OFFICER">Nodal Officer (Technical & WBS Gatekeeper)</option>
              <option value="CONTRACTOR">Contractor (Submissions & Progress Entry)</option>
              <option value="SITE_ENGINEER">Site Engineer (Physical Ground Inspection)</option>
              <option value="FINANCE_OFFICER">Finance Officer (Payment Release Engine)</option>
              <option value="MANAGEMENT">Management (MD Strategic Reviewer - Read-Only)</option>
              <option value="ADMIN">System Administrator (Master Control)</option>
            </Select>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={loading}
              className="bg-[#047857] text-white text-xs font-semibold px-6 py-2 rounded-full hover:bg-[#065f46] transition-all flex items-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <UserPlus className="w-3.5 h-3.5" />}
              {loading ? "Creating User..." : "Create Account & Allocate Role"}
            </button>
          </div>
        </fieldset>
      </form>
    </div>
  );
}
