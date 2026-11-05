"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Lock, Mail, ShieldAlert, Sparkles, Shield, Loader2, ArrowRight } from "lucide-react";

interface RoleOption {
  id: string;
  name: string;
  label: string;
  description?: string;
  isSystem: boolean;
}

const DEFAULT_ROLE_EMAILS: Record<string, string> = {
  ADMIN: "admin@jkspdc.in",
  NODAL_OFFICER: "nodal.officer@jkspdc.in",
  CONTRACTOR: "arbaazforgames@gmail.com",
  SITE_ENGINEER: "site.eng@jkspdc.in",
  FINANCE_OFFICER: "finance@jkspdc.in",
  MANAGEMENT: "md@jkspdc.in",
};

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingRole, setLoadingRole] = useState<string | null>(null);
  const [availableRoles, setAvailableRoles] = useState<RoleOption[]>([]);
  const [rolesLoading, setRolesLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    async function loadRoles() {
      try {
        const res = await fetch("/api/roles");
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.roles)) {
            setAvailableRoles(data.roles);
          }
        }
      } catch (err) {
        console.error("Failed to load dynamic roles", err);
      } finally {
        setRolesLoading(false);
      }
    }
    loadRoles();
  }, []);

  const handleRoleSelect = (roleName: string) => {
    setError("");
    const targetEmail = DEFAULT_ROLE_EMAILS[roleName] || `${roleName.toLowerCase().replace(/[^a-z0-9]+/g, ".")}@jkspdc.in`;
    setEmail(targetEmail);
    setPassword("");
    setInfo(`Selected ${roleName.replace(/_/g, " ")}. Please enter password to sign in.`);
    // Focus password input
    const pwdInput = document.getElementById("password-input");
    if (pwdInput) pwdInput.focus();
  };

  const handleCredentialLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      setError("Please enter your official email address.");
      return;
    }
    if (!password) {
      setError("Please enter your password.");
      return;
    }
    setError("");
    setInfo("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/sign-in/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          password: password,
        }),
      });

      const data = await res.json();
      if (res.ok) {
        window.location.href = "/dashboard";
      } else {
        setError(data.message || data.error || "Authentication failed. Invalid email or password.");
      }
    } catch (err: any) {
      setError("Authentication error: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md bg-white border border-[#e3e8ee] rounded-2xl p-8 shadow-xl space-y-6">
      <div className="text-center">
        <div className="w-28 h-16 mx-auto mb-3 flex items-center justify-center p-1 bg-white rounded-xl border border-slate-100 shadow-xs">
          <img
            src="/jkspdc-logo.png"
            alt="JKSPDC Official Logo"
            className="w-full h-full object-contain"
          />
        </div>
        <h1 className="text-xl font-light tracking-tight text-[#0d253d]">
          JKSPDC <span className="font-semibold text-emerald-700">Tracking System</span>
        </h1>
        <p className="text-xs text-[#64748d] mt-1">
          End-to-End Enterprise Project Lifecycle &amp; Access Control
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {info && (
        <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 text-xs flex items-center gap-2">
          <Shield className="w-4 h-4 shrink-0" />
          <span>{info}</span>
        </div>
      )}

      {/* Role Quick Access */}
      <div className="bg-emerald-50/50 border border-emerald-200 rounded-xl p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-900">
            <Sparkles className="w-3.5 h-3.5 text-emerald-700" />
            <span>Select Active Role to Sign In</span>
          </div>
          <span className="text-[10px] text-emerald-800 bg-emerald-100 font-bold px-2 py-0.5 rounded-full">
            {availableRoles.length} Roles Active
          </span>
        </div>

        <p className="text-[11px] text-[#64748d]">
          Select role to fill official email, then provide your password:
        </p>

        {rolesLoading ? (
          <div className="py-4 flex items-center justify-center gap-2 text-xs text-[#64748d]">
            <Loader2 className="w-4 h-4 animate-spin text-emerald-700" />
            <span>Loading active roles...</span>
          </div>
        ) : (
          <div className="max-h-52 overflow-y-auto space-y-1.5 pr-1">
            {availableRoles.map((r) => {
              const isSelectedLoading = loadingRole === r.name;
              return (
                <button
                  key={r.id || r.name}
                  type="button"
                  disabled={loading}
                  onClick={() => handleRoleSelect(r.name)}
                  className={`w-full text-left p-2.5 rounded-xl border text-xs font-semibold transition-all flex items-center justify-between cursor-pointer ${
                    r.isSystem
                      ? "bg-white hover:bg-emerald-50/80 border-[#cbd5e1] hover:border-emerald-500 text-[#0d253d]"
                      : "bg-emerald-50/70 hover:bg-emerald-100/80 border-emerald-300 text-emerald-950 shadow-2xs"
                  } disabled:opacity-50`}
                >
                  <div className="flex items-center gap-2 truncate">
                    <Shield className={`w-3.5 h-3.5 shrink-0 ${r.isSystem ? "text-slate-600" : "text-emerald-700"}`} />
                    <span className="truncate">{r.label || r.name.replace(/_/g, " ")}</span>
                    {!r.isSystem && (
                      <span className="text-[9px] bg-emerald-200/80 text-emerald-900 px-1.5 py-0.2 rounded font-bold uppercase shrink-0">
                        Custom Role
                      </span>
                    )}
                  </div>
                  {isSelectedLoading ? (
                    <Loader2 className="w-3.5 h-3.5 text-emerald-700 animate-spin shrink-0" />
                  ) : (
                    <ArrowRight className="w-3 h-3 text-[#64748d] shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="relative flex py-1 items-center">
        <div className="flex-grow border-t border-[#e3e8ee]"></div>
        <span className="flex-shrink mx-3 text-[10px] text-[#64748d] uppercase tracking-wider font-semibold">
          Enter Account Credentials
        </span>
        <div className="flex-grow border-t border-[#e3e8ee]"></div>
      </div>

      <form onSubmit={handleCredentialLogin} className="space-y-3">
        <fieldset disabled={loading} className="space-y-3 border-0 p-0 m-0 min-w-0">
          <div>
            <label className="block text-xs font-medium text-[#64748d] mb-1">Official Email Address</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#64748d] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="e.g. admin@jkspdc.in"
                className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl pl-9 pr-4 py-2.5 text-xs text-[#0d253d] focus:outline-none focus:border-emerald-700"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#64748d] mb-1">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#64748d] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="password-input"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter account password"
                className="w-full bg-[#f6f9fc] border border-[#a8c3de] rounded-xl pl-9 pr-4 py-2.5 text-xs text-[#0d253d] focus:outline-none focus:border-emerald-700"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-emerald-700 text-white text-xs font-semibold py-2.5 rounded-xl hover:bg-emerald-800 transition-all flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer shadow-xs"
          >
            {loading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> Authenticating...
              </>
            ) : (
              "Sign In with Credentials"
            )}
          </button>
        </fieldset>
      </form>
    </div>
  );
}
