"use client";

import { use } from "react";
import { useState } from "react";
import { useProjectDetail, useLockBaseline } from "@/hooks/use-projects";
import { PertChart } from "@/components/projects/pert-chart";
import { PhaseTimeline } from "@/components/phases/phase-timeline";
import { PhaseStatusBadge } from "@/components/phases/phase-status-badge";
import { DelayAnalyticsPanel } from "@/components/delay/delay-analytics-panel";
import { DocumentVersionTable } from "@/components/documents/document-version-table";
import { PaymentEligibilityCard } from "@/components/payments/payment-eligibility-card";
import { ShieldCheck, Lock, Upload, FileText, IndianRupee, MessageSquare, AlertTriangle, Loader2 } from "lucide-react";
import { format } from "date-fns";

export default function ProjectDetailPage({ params }: { params: Promise<{ projectId: string }> }) {
  const resolvedParams = use(params);
  const projectId = resolvedParams.projectId;
  const { data: project, isLoading, refetch } = useProjectDetail(projectId);
  const lockBaselineMutation = useLockBaseline(projectId);

  const [activeTab, setActiveTab] = useState<"pert" | "phases" | "payments" | "documents" | "delay">("pert");

  if (isLoading || !project) {
    return (
      <div className="min-h-[400px] flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-[#533afd] animate-spin" />
      </div>
    );
  }

  const handleLockBaseline = () => {
    if (confirm("Are you sure you want to approve the WBS schedule and lock the Baseline? This will generate the official PERT network.")) {
      lockBaselineMutation.mutate();
    }
  };

  return (
    <div className="space-y-8">
      {/* Header Banner */}
      <div className="bg-white border border-[#e3e8ee] rounded-2xl p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <h1 className="text-xl font-bold text-[#0d253d]">{project.title}</h1>
            <PhaseStatusBadge status={project.status} />
          </div>
          <p className="text-xs text-[#64748d]">
            Code: <span className="font-mono text-[#0d253d] font-semibold">{project.code}</span> · LOA:{" "}
            <span className="font-medium text-[#0d253d]">{project.loaNumber}</span> · Contractor:{" "}
            <span className="font-medium text-[#0d253d]">{project.contractorName}</span>
          </p>
        </div>

        <div className="flex items-center gap-3">
          {!project.baselineLocked ? (
            <button
              onClick={handleLockBaseline}
              disabled={lockBaselineMutation.isPending}
              className="bg-[#533afd] hover:bg-[#4434d4] text-white text-xs font-semibold px-5 py-2.5 rounded-full transition-all shadow-sm flex items-center gap-2"
            >
              <Lock className="w-4 h-4" />
              {lockBaselineMutation.isPending ? "Locking Baseline..." : "Approve WBS & Lock Baseline"}
            </button>
          ) : (
            <div className="flex items-center gap-2 text-xs font-medium text-emerald-700 bg-emerald-50 px-4 py-2 rounded-full border border-emerald-200">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              Baseline Locked ({format(new Date(project.baselineLockedAt!), "MMM dd, yyyy")})
            </div>
          )}
        </div>
      </div>

      {/* Contract & Financial Overview Bar */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white border border-[#e3e8ee] p-4 rounded-xl shadow-xs">
          <span className="text-[10px] text-[#64748d] uppercase font-bold">Total Contract Value</span>
          <p className="text-lg font-bold font-tabular text-[#0d253d] mt-0.5">
            ₹{project.contractValue.toLocaleString("en-IN")}
          </p>
        </div>
        <div className="bg-white border border-[#e3e8ee] p-4 rounded-xl shadow-xs">
          <span className="text-[10px] text-[#64748d] uppercase font-bold">Max LD Percentage Cap</span>
          <p className="text-lg font-bold font-tabular text-[#ea2261] mt-0.5">{project.maxLdPercentage}%</p>
        </div>
        <div className="bg-white border border-[#e3e8ee] p-4 rounded-xl shadow-xs">
          <span className="text-[10px] text-[#64748d] uppercase font-bold">Total Phases Tracked</span>
          <p className="text-lg font-bold font-tabular text-[#533afd] mt-0.5">{project.phases?.length || 0}</p>
        </div>
        <div className="bg-white border border-[#e3e8ee] p-4 rounded-xl shadow-xs">
          <span className="text-[10px] text-[#64748d] uppercase font-bold">HEP / EWS Field Scope</span>
          <p className="text-lg font-bold text-emerald-600 mt-0.5">
            {project.isEwsProject ? "Active Monitoring" : "Standard Contract"}
          </p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex border-b border-[#e3e8ee] gap-8">
        {[
          { id: "pert", label: "PERT Network & CPM", icon: ShieldCheck },
          { id: "phases", label: "Phase Baseline & Progress", icon: Lock },
          { id: "payments", label: "Milestone Payments", icon: IndianRupee },
          { id: "documents", label: "Documents & Versions", icon: FileText },
          { id: "delay", label: "Delay Attribution & LD Engine", icon: AlertTriangle },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`pb-3 text-xs font-medium flex items-center gap-2 border-b-2 transition-all ${
                isActive
                  ? "border-[#533afd] text-[#533afd] font-semibold"
                  : "border-transparent text-[#64748d] hover:text-[#0d253d]"
              }`}
            >
              <Icon className="w-4 h-4" /> {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Contents */}
      {activeTab === "pert" && <PertChart nodes={project.pertNodes || []} />}

      {activeTab === "phases" && <PhaseTimeline phases={project.phases || []} />}

      {activeTab === "payments" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {project.payments?.length === 0 ? (
            <div className="col-span-2 p-8 text-center bg-white border border-[#e3e8ee] rounded-xl text-xs text-[#64748d]">
              No payment milestones created for this project yet.
            </div>
          ) : (
            project.payments?.map((payment) => (
              <PaymentEligibilityCard key={payment.id} payment={payment} canRelease={true} />
            ))
          )}
        </div>
      )}

      {activeTab === "documents" && <DocumentVersionTable documents={project.documents || []} />}

      {activeTab === "delay" && (
        <DelayAnalyticsPanel
          projectId={project.id}
          contractValue={project.contractValue}
          onSuccess={() => refetch()}
        />
      )}
    </div>
  );
}
