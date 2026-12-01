"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Lock,
  Mail,
  ShieldAlert,
  Sparkles,
  Shield,
  Loader2,
  ArrowRight,
  Eye,
  EyeOff,
  CheckCircle2,
  KeyRound,
} from "lucide-react";

interface RoleOption {
  id: string;
  name: string;
  label: string;
  description?: string;
  isSystem: boolean;
}

const DEFAULT_ROLE_CREDENTIALS: Record<
  string,
  { email: string; password: string; name: string; label: string; tag: string }
> = {
  ADMIN: {
    email: "admin@jkspdc.in",
    password: "123456",
    name: "System Administrator",
    label: "Admin",
    tag: "Superuser",
  },
  NODAL_OFFICER: {
    email: "nodal.officer@jkspdc.in",
    password: "Admin@123",
    name: "Er. Ramesh Kumar",
    label: "Nodal Officer",
    tag: "Project Owner",
  },
  CONTRACTOR: {
    email: "arbaazforgames@gmail.com",
    password: "123456",
    name: "M/S Chenab Valley",
    label: "Contractor",
    tag: "Executing Agency",
  },
  SITE_ENGINEER: {
    email: "site.eng@jkspdc.in",
    password: "Admin@123",
    name: "Er. Altaf Hussain",
    label: "Site Engineer",
    tag: "Field Inspections",
  },
  FINANCE_OFFICER: {
    email: "finance@jkspdc.in",
    password: "Admin@123",
    name: "Sunil Sharma",
    label: "Finance Officer",
    tag: "Disbursements",
  },
  MANAGEMENT: {
    email: "md@jkspdc.in",
    password: "Admin@123",
    name: "Managing Director",
    label: "Management (MD)",
    tag: "Executive",
  },
};

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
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

  const executeSignIn = async (targetEmail: string, targetPassword: string, roleName?: string) => {
    setError("");
    setInfo("");
    setLoading(true);
    if (roleName) setLoadingRole(roleName);

    try {
      const res = await fetch("/api/auth/sign-in/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: targetEmail.trim().toLowerCase(),
          password: targetPassword,
        }),
      });

      const contentType = res.headers.get("content-type") || "";
      let data: any = {};
      if (contentType.includes("application/json")) {
        try {
          data = await res.json();
        } catch {
          data = {};
        }
      } else {
        throw new Error(
          "Authentication service is currently initializing or unreachable. Please wait a moment and retry."
        );
      }

      if (res.ok) {
        setInfo("Authentication successful. Redirecting to workspace...");
        window.location.href = "/dashboard";
      } else {
        setError(
          data.message ||
            data.error ||
            "Authentication failed. Please verify your credentials or select a role."
        );
        setLoading(false);
        setLoadingRole(null);
      }
    } catch (err: any) {
      const rawMsg = String(err?.message || "");
      if (rawMsg.includes("is not valid JSON") || rawMsg.includes("Unexpected token") || rawMsg.includes("<!DOCTYPE")) {
        setError("Authentication service is currently initializing or unreachable. Please wait a moment and retry.");
      } else {
        setError(rawMsg || "Network or authentication error occurred. Please retry.");
      }
      setLoading(false);
      setLoadingRole(null);
    }
  };

  const handleQuickRoleSignIn = (roleName: string) => {
    const creds = DEFAULT_ROLE_CREDENTIALS[roleName];
    const targetEmail = creds?.email || `${roleName.toLowerCase().replace(/[^a-z0-9]+/g, ".")}@jkspdc.in`;
    const targetPassword = creds?.password || "Admin@123";

    setEmail(targetEmail);
    setPassword(targetPassword);

    executeSignIn(targetEmail, targetPassword, roleName);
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
    executeSignIn(email, password);
  };

  return (
    <div className="w-full max-w-md bg-white border border-slate-200/80 rounded-2xl p-7 shadow-lg shadow-slate-200/50 space-y-5">
      {/* Brand Header */}
      <div className="text-center">
        <div className="w-24 h-14 mx-auto mb-2.5 flex items-center justify-center p-1 bg-white rounded-xl border border-slate-100 shadow-xs">
          <img
            src="/jkspdc-logo.png"
            alt="JKSPDC Official Logo"
            className="w-full h-full object-contain"
          />
        </div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900">
          JKSPDC <span className="text-[#0077b6]">Works &amp; Contract Portal</span>
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Enterprise Project Lifecycle &amp; Access Control
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2 animate-in fade-in">
          <ShieldAlert className="w-4 h-4 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {info && (
        <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-[#0077b6] text-xs flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-[#0077b6]" />
          <span>{info}</span>
        </div>
      )}

      {/* 1-Click Role Direct Sign-In */}
      <div className="bg-sky-50/60 border border-sky-100 rounded-2xl p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
            <Sparkles className="w-3.5 h-3.5 text-[#0077b6]" />
            <span>1-Click Role Sign In</span>
          </div>
          <span className="text-[10px] text-[#0077b6] bg-sky-100 font-bold px-2 py-0.5 rounded-full">
            Fast Access
          </span>
        </div>

        <p className="text-[11px] text-slate-500">
          Click any active role to authenticate instantly into the portal:
        </p>

        {rolesLoading ? (
          <div className="py-4 flex items-center justify-center gap-2 text-xs text-slate-400">
            <Loader2 className="w-4 h-4 animate-spin text-[#0077b6]" />
            <span>Loading active roles...</span>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {availableRoles.map((r) => {
              const isSelectedLoading = loadingRole === r.name;
              const creds = DEFAULT_ROLE_CREDENTIALS[r.name];
              const roleLabel = creds?.label || r.label || r.name.replace(/_/g, " ");
              const roleTag = creds?.tag || (r.isSystem ? "Official" : "Custom");

              return (
                <button
                  key={r.id || r.name}
                  type="button"
                  disabled={loading}
                  onClick={() => handleQuickRoleSignIn(r.name)}
                  className={`text-left p-2.5 rounded-xl border transition-all flex flex-col justify-between cursor-pointer group hover:shadow-xs active:scale-[0.98] ${
                    isSelectedLoading
                      ? "bg-sky-100 border-[#0077b6] ring-2 ring-[#0077b6]/30"
                      : "bg-white hover:bg-sky-50/80 border-slate-200 hover:border-[#0077b6]"
                  } disabled:opacity-50`}
                >
                  <div className="flex items-center justify-between gap-1 w-full">
                    <span className="text-xs font-bold text-slate-900 truncate">
                      {roleLabel}
                    </span>
                    {isSelectedLoading ? (
                      <Loader2 className="w-3.5 h-3.5 text-[#0077b6] animate-spin shrink-0" />
                    ) : (
                      <ArrowRight className="w-3 h-3 text-slate-400 group-hover:text-[#0077b6] group-hover:translate-x-0.5 transition-all shrink-0" />
                    )}
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[10px]">
                    <span className="text-slate-400 truncate max-w-[90px]">
                      {creds?.email ? creds.email.split("@")[0] : r.name.toLowerCase()}
                    </span>
                    <span className="text-[9px] font-semibold px-1.5 py-0.2 rounded bg-sky-100 text-[#0077b6]">
                      {roleTag}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Divider */}
      <div className="relative flex py-1 items-center">
        <div className="flex-grow border-t border-slate-200/80"></div>
        <span className="flex-shrink mx-3 text-[10px] text-slate-400 uppercase tracking-wider font-semibold">
          Or Enter Registered Credentials
        </span>
        <div className="flex-grow border-t border-slate-200/80"></div>
      </div>

      {/* Manual Credential Form */}
      <form onSubmit={handleCredentialLogin} className="space-y-3.5">
        <fieldset disabled={loading} className="space-y-3.5 border-0 p-0 m-0 min-w-0">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Official Email Address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="e.g. nodal.officer@jkspdc.in"
                className="w-full bg-[#f4f7fa] border border-slate-200/80 rounded-xl pl-9 pr-4 py-2.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0077b6] focus:border-transparent transition-all"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-semibold text-slate-700">
                Account Password
              </label>
              {password && (
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="text-[11px] text-[#0077b6] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                  <span>{showPassword ? "Hide" : "Show"}</span>
                </button>
              )}
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="password-input"
                type={showPassword ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password (e.g. Admin@123 or 123456)"
                className="w-full bg-[#f4f7fa] border border-slate-200/80 rounded-xl pl-9 pr-4 py-2.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0077b6] focus:border-transparent transition-all"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#0077b6] hover:bg-[#00669e] text-white text-xs font-semibold py-2.5 rounded-xl transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer shadow-xs shadow-blue-500/20 active:translate-y-px"
          >
            {loading && !loadingRole ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> Authenticating...
              </>
            ) : (
              <>
                <KeyRound className="w-3.5 h-3.5" /> Sign In with Credentials
              </>
            )}
          </button>
        </fieldset>
      </form>
    </div>
  );
}
