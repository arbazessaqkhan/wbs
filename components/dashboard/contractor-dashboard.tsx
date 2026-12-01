"use client";

import Link from "next/link";
import { ProjectDTO } from "@/types";
import {
  Upload,
  ArrowRight,
  Clock,
  AlertTriangle,
  Building2,
  FileCheck,
  IndianRupee,
  CheckCircle2,
  ShieldAlert,
  FileText,
} from "lucide-react";
import { PhaseStatusBadge } from "@/components/phases/phase-status-badge";

interface ContractorDashboardProps {
  projects: ProjectDTO[];
}

export function ContractorDashboard({ projects }: ContractorDashboardProps) {
  // Compute contractor execution metrics
  const totalAwardedValue = projects.reduce((sum, p) => sum + (p.contractValue || 0), 0);

  // Compute eligible verified payments
  const eligiblePaymentAmount = projects.reduce((total, proj) => {
    const milestones = (proj.phases || []).flatMap((ph: any) => ph.milestones || []);
    const verifiedSum = milestones
      .filter((m: any) => m.verifiedBySiteEng && (m.status === "COMPLETED" || m.status === "APPROVED"))
      .reduce((sum: number, m: any) => sum + (m.amount || 0), 0);
    return total + verifiedSum;
  }, 0);

  // Active EOT requests / notices
  const allNotices = projects.flatMap((p) => {
    const projDelay = (p.delayAnalytics || []).map((r: any) => ({ ...r, projectTitle: p.title, projectId: p.id }));
    const phaseDelay = (p.phases || []).flatMap((ph: any) =>
      (ph.delayAnalytics || []).map((r: any) => ({ ...r, projectTitle: p.title, projectId: p.id, phaseTitle: ph.title }))
    );
    return [...projDelay, ...phaseDelay];
  });

  const activeLdNotices = allNotices.filter((n: any) => n.ldApplied || n.requestStatus === "APPROVED_WITH_LD");

  return (
    <div className="space-y-6 font-sans pb-28">
      {/* Header Banner matching Image 1 */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#0077b6] text-white flex items-center justify-center shadow-md shadow-blue-500/20 shrink-0">
            <Building2 className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Contractor Execution Portal</h1>
              <span className="bg-sky-50 text-[#0077b6] text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full border border-sky-200/80">
                Partner Workspace
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5 max-w-2xl">
              Submit WBS schedule proposals, upload milestone progress proof, track eligible billing payments, and submit EOT justifications
            </p>
          </div>
        </div>
      </div>

      {/* Execution KPIs matching Image 1 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200/80 p-5 rounded-2xl shadow-xs hover:border-[#0077b6] transition-all flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">Awarded Work Packages</span>
            <div className="w-8 h-8 rounded-xl bg-sky-50 text-[#0077b6] flex items-center justify-center">
              <Building2 className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold font-tabular text-slate-900 mt-2">{projects.length}</p>
          <span className="text-[11px] text-slate-500 block mt-1 font-mono">
            Total Value: ₹{totalAwardedValue.toLocaleString("en-IN")}
          </span>
        </div>

        <div className="bg-white border border-slate-200/80 p-5 rounded-2xl shadow-xs hover:border-emerald-500 transition-all flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">Eligible Unlocked Billing</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <IndianRupee className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold font-tabular text-emerald-600 mt-2">
            ₹{eligiblePaymentAmount.toLocaleString("en-IN")}
          </p>
          <span className="text-[11px] text-emerald-700 font-medium block mt-1">
            Site-Verified Milestones Ready for Billing
          </span>
        </div>

        <div className="bg-white border border-slate-200/80 p-5 rounded-2xl shadow-xs hover:border-amber-500 transition-all flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">Formal LD Orders Received</span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <ShieldAlert className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold font-tabular text-amber-600 mt-2">{activeLdNotices.length}</p>
          <span className="text-[11px] text-amber-700 font-medium block mt-1">
            Official Orders Open for Justification
          </span>
        </div>

        <div className="bg-white border border-slate-200/80 p-5 rounded-2xl shadow-xs hover:border-purple-500 transition-all flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">Pending Document Proofs</span>
            <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
              <FileText className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold font-tabular text-slate-900 mt-2">
            {projects.reduce((sum, p) => sum + ((p.documents || []).length === 0 ? 1 : 0), 0)}
          </p>
          <span className="text-[11px] text-purple-700 font-medium block mt-1">
            Compliance Submissions Needed
          </span>
        </div>
      </div>

      {/* Active Work Execution Packages */}
      <div className="bg-white border border-[#e3e8ee] rounded-2xl p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between border-b border-[#e3e8ee] pb-4">
          <div>
            <h2 className="text-base font-bold text-[#0d253d] flex items-center gap-2">
              <Upload className="w-5 h-5 text-[#047857]" />
              Active Work Execution Packages & Submission Entry
            </h2>
            <p className="text-xs text-[#64748d]">
              Submit phase execution updates, upload site documents, and track milestone verification
            </p>
          </div>
        </div>

        <div className="divide-y divide-[#e3e8ee]">
          {projects.map((proj) => {
            const phases = proj.phases || [];
            const completedPhases = phases.filter((ph) => ph.status === "COMPLETED" || ph.status === "APPROVED").length;
            const progressPercent = phases.length > 0 ? Math.round((completedPhases / phases.length) * 100) : 0;

            return (
              <div key={proj.id} className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50 p-2 rounded-xl transition-all">
                <div className="space-y-1 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-xs font-bold text-[#0d253d]">{proj.title}</h3>
                    <span className="text-[10px] font-mono font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                      {proj.code}
                    </span>
                    <PhaseStatusBadge status={proj.status} />
                    <span
                      className={`text-[9px] font-bold px-2 py-0.5 rounded-full border ${
                        proj.baselineLocked
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : "bg-amber-50 text-amber-700 border-amber-200"
                      }`}
                    >
                      {proj.baselineLocked ? "🔒 Schedule Locked" : "⚠️ Baseline Pending"}
                    </span>
                  </div>

                  <p className="text-[11px] text-[#64748d] font-mono">
                    LOA Ref: <strong className="text-slate-800">{proj.loaNumber || "N/A"}</strong> · Contract Value: <strong className="text-slate-800">₹{(proj.contractValue || 0).toLocaleString("en-IN")}</strong>
                  </p>
                </div>

                <div className="flex items-center gap-4 shrink-0 flex-wrap">
                  {/* Progress bar */}
                  <div className="w-32 space-y-1">
                    <div className="flex justify-between text-[10px] text-[#64748d] font-mono font-semibold">
                      <span>Progress</span>
                      <span>{progressPercent}%</span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#047857] transition-all duration-300"
                        style={{ width: `${progressPercent}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Link
                      href={`/projects/${proj.id}`}
                      className="bg-[#047857] text-white text-xs font-semibold px-4 py-2 rounded-xl hover:bg-[#065f46] transition-all flex items-center gap-1.5 shadow-2xs"
                    >
                      <Upload className="w-3.5 h-3.5" /> Submit Progress & Docs
                    </Link>
                    <Link
                      href={`/milestones`}
                      className="bg-slate-100 hover:bg-slate-200 text-[#0d253d] text-xs font-semibold px-3 py-2 rounded-xl border border-slate-300 transition-all"
                    >
                      View Milestones
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Formal Orders & Delay Notice Center */}
      {activeLdNotices.length > 0 && (
        <div className="bg-white border border-[#e3e8ee] rounded-2xl p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-[#e3e8ee] pb-4">
            <div>
              <h2 className="text-base font-bold text-[#0d253d] flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-rose-600" />
                Formal Orders & Delay Review Notice Center
              </h2>
              <p className="text-xs text-[#64748d]">
                Official LD impositions and delay notices issued by Nodal Officer requiring contractor response
              </p>
            </div>
            <span className="text-xs font-mono font-bold text-rose-800 bg-rose-50 px-3 py-1 rounded-full border border-rose-200">
              {activeLdNotices.length} Formal Orders Active
            </span>
          </div>

          <div className="space-y-3">
            {activeLdNotices.map((notice: any, idx: number) => (
              <div key={`contractor-notice-${notice.id || "no-id"}-${idx}`} className="p-4 bg-rose-50/60 border border-rose-200 rounded-xl space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold uppercase bg-rose-200 text-rose-900 px-2 py-0.5 rounded font-mono">
                      Official LD Order
                    </span>
                    <span className="text-xs font-bold text-[#0d253d]">{notice.projectTitle}</span>
                  </div>
                  <span className="text-xs font-mono font-bold text-rose-700">
                    Penalty: ₹{(notice.ldAmount || 0).toLocaleString("en-IN")}
                  </span>
                </div>
                <p className="text-xs text-slate-700 italic">
                  "{notice.reason || "Liquidated Damages Imposition Order"}"
                </p>
                <div className="pt-2 border-t border-rose-200 flex justify-between items-center text-[10px] font-mono text-slate-600">
                  <span>Scope: {notice.scope === "ENTIRE_PROJECT" ? "Entire Project" : "Specific Phase"}</span>
                  <Link
                    href="/milestones"
                    className="text-xs font-bold text-[#047857] hover:underline flex items-center gap-1"
                  >
                    Submit Clarification / Justification <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
