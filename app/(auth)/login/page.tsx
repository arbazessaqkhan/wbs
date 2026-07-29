"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, Mail, ShieldAlert, Sparkles, UserCheck, Shield } from "lucide-react";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleDemoLogin = async (role: string) => {
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/demo-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role }),
      });

      const data = await res.json();
      if (res.ok) {
        window.location.href = "/dashboard";
      } else {
        setError(data.error || "Failed to log in with demo account.");
      }
    } catch (err: any) {
      setError("Demo auth error: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md bg-white border border-[#e3e8ee] rounded-2xl p-8 shadow-xl space-y-6">
      <div className="text-center">
        <div className="w-12 h-12 rounded-full bg-[#533afd] text-white font-bold text-lg flex items-center justify-center mx-auto mb-3 shadow-md">
          JK
        </div>
        <h1 className="text-xl font-light tracking-tight text-[#0d253d]">
          JKSPDC <span className="font-semibold text-[#533afd]">Tracking System</span>
        </h1>
        <p className="text-xs text-[#64748d] mt-1">
          End-to-End Enterprise Project Lifecycle & Financial Control
        </p>
      </div>

      {/* Instant Demo Role Login Selector */}
      <div className="bg-[#f6f9fc] border border-[#b9b9f9] rounded-xl p-4 space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#4434d4]">
          <Sparkles className="w-3.5 h-3.5 text-[#533afd]" />
          <span>Quick Demo Access (Select Role to Login)</span>
        </div>
        <p className="text-[11px] text-[#64748d]">
          Click any role below to switch session role and test specific workspace:
        </p>

        <div className="grid grid-cols-1 gap-1.5 pt-1">
          <button
            type="button"
            onClick={() => handleDemoLogin("ADMIN")}
            className="w-full bg-[#4527a0] text-white text-xs font-semibold py-2 rounded-full hover:bg-[#311b92] transition-all flex items-center justify-center gap-2 shadow-xs"
          >
            <Shield className="w-3.5 h-3.5 text-purple-200" /> Sign in as Admin (Master CRUDs & User Control)
          </button>
          <button
            type="button"
            onClick={() => handleDemoLogin("NODAL_OFFICER")}
            className="w-full bg-[#533afd] text-white text-xs font-medium py-2 rounded-full hover:bg-[#4434d4] transition-all flex items-center justify-center gap-2 shadow-xs"
          >
            <UserCheck className="w-3.5 h-3.5" /> Sign in as Nodal Officer (Technical & Baseline Gatekeeper)
          </button>
          <button
            type="button"
            onClick={() => handleDemoLogin("CONTRACTOR")}
            className="w-full bg-[#1c1e54] text-white text-xs font-medium py-2 rounded-full hover:bg-[#0d253d] transition-all flex items-center justify-center gap-2"
          >
            Sign in as Contractor (Submissions & Progress)
          </button>
          <div className="grid grid-cols-3 gap-1.5 pt-1">
            <button
              type="button"
              onClick={() => handleDemoLogin("FINANCE_OFFICER")}
              className="bg-emerald-600 text-white text-[11px] font-medium py-1.5 rounded-full hover:bg-emerald-700 transition-all text-center"
            >
              Finance Officer
            </button>
            <button
              type="button"
              onClick={() => handleDemoLogin("SITE_ENGINEER")}
              className="bg-amber-600 text-white text-[11px] font-medium py-1.5 rounded-full hover:bg-amber-700 transition-all text-center"
            >
              Site Engineer
            </button>
            <button
              type="button"
              onClick={() => handleDemoLogin("MANAGEMENT")}
              className="bg-[#64748d] text-white text-[11px] font-medium py-1.5 rounded-full hover:bg-[#0d253d] transition-all text-center"
            >
              MD Reviewer
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="relative flex py-1 items-center">
        <div className="flex-grow border-t border-[#e3e8ee]"></div>
        <span className="flex-shrink mx-3 text-[10px] text-[#64748d] uppercase tracking-wider font-semibold">
          Or Enter Credentials
        </span>
        <div className="flex-grow border-t border-[#e3e8ee]"></div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleDemoLogin("ADMIN");
        }}
        className="space-y-3"
      >
        <div>
          <label className="block text-xs font-medium text-[#64748d] mb-1">Official Email</label>
          <div className="relative">
            <Mail className="w-4 h-4 text-[#64748d] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@jkspdc.in"
              className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg pl-9 pr-4 py-2 text-xs text-[#0d253d]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#64748d] mb-1">Password</label>
          <div className="relative">
            <Lock className="w-4 h-4 text-[#64748d] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-lg pl-9 pr-4 py-2 text-xs text-[#0d253d]"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-[#533afd] text-white text-xs font-medium py-2.5 rounded-full hover:bg-[#4434d4] transition-all"
        >
          {loading ? "Authenticating..." : "Sign In"}
        </button>
      </form>
    </div>
  );
}
