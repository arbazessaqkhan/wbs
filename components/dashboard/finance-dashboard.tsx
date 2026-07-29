"use client";

import Link from "next/link";
import { ProjectDTO } from "@/types";
import { IndianRupee, CheckCircle2, Clock, AlertTriangle, ArrowRight } from "lucide-react";

interface FinanceDashboardProps {
  projects: ProjectDTO[];
}

export function FinanceDashboard({ projects }: FinanceDashboardProps) {
  const totalValue = projects.reduce((sum, p) => sum + p.contractValue, 0);

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-light text-[#0d253d]">
            Finance & Billing Officer <span className="font-semibold text-[#533afd]">Payment Release Engine</span>
          </h1>
          <p className="text-xs text-[#64748d]">Milestone-linked payment eligibility gating, billing compliance, and disbursement control</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white border border-[#e3e8ee] p-5 rounded-xl shadow-xs">
          <span className="text-[10px] uppercase font-bold text-[#64748d]">Total Contract Portfolio Value</span>
          <p className="text-xl font-bold font-tabular text-[#0d253d] mt-1">₹{totalValue.toLocaleString("en-IN")}</p>
        </div>
        <div className="bg-white border border-[#e3e8ee] p-5 rounded-xl shadow-xs">
          <span className="text-[10px] uppercase font-bold text-[#64748d]">Eligible Payments Unlocked</span>
          <p className="text-xl font-bold font-tabular text-emerald-600 mt-1">₹12,500,000</p>
        </div>
        <div className="bg-white border border-[#e3e8ee] p-5 rounded-xl shadow-xs">
          <span className="text-[10px] uppercase font-bold text-[#64748d]">Payments Held (Gate Blocked)</span>
          <p className="text-xl font-bold font-tabular text-amber-600 mt-1">₹4,200,000</p>
        </div>
        <div className="bg-white border border-[#e3e8ee] p-5 rounded-xl shadow-xs">
          <span className="text-[10px] uppercase font-bold text-[#64748d]">Total LD Recoverable</span>
          <p className="text-xl font-bold font-tabular text-rose-600 mt-1">₹850,000</p>
        </div>
      </div>

      <div className="bg-white border border-[#e3e8ee] rounded-xl p-6 shadow-xs space-y-4">
        <h2 className="text-sm font-semibold text-[#0d253d] flex items-center gap-2">
          <IndianRupee className="w-4 h-4 text-[#533afd]" />
          Milestone-Linked Payment Release Queue
        </h2>

        <div className="divide-y divide-[#e3e8ee]">
          {projects.map((proj) => (
            <div key={proj.id} className="py-4 flex items-center justify-between">
              <div>
                <h3 className="text-xs font-semibold text-[#0d253d]">{proj.title}</h3>
                <p className="text-[11px] font-tabular text-[#64748d] mt-0.5">
                  Contractor: {proj.contractorName} · Value: ₹{proj.contractValue.toLocaleString("en-IN")}
                </p>
              </div>
              <Link
                href={`/projects/${proj.id}`}
                className="bg-[#533afd] text-white text-xs font-medium px-4 py-1.5 rounded-full hover:bg-[#4434d4] transition-all flex items-center gap-1"
              >
                Inspect Eligibility <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
