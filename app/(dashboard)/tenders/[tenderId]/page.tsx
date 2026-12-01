"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTender, useUpdateTender, TenderDTO } from "@/hooks/use-tenders";
import { useSession } from "@/lib/auth-client";
import {
  FileText,
  Calendar,
  Layers,
  Award,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Clock,
  Building2,
  Users,
  Plus,
  ArrowLeft,
  ArrowRight,
  Loader2,
  ExternalLink,
  Shield,
  Download,
  Check,
  Eye,
  EyeOff,
  Briefcase,
  History,
  FileCheck,
  X,
  Upload,
  Paperclip,
} from "lucide-react";
import { format } from "date-fns";
import { Select } from "@/components/ui/select";
import { toast } from "@/components/ui/toast";

export default function TenderDetailPage({ params }: { params: Promise<{ tenderId: string }> }) {
  const { tenderId } = use(params);
  const searchParams = useSearchParams();
  const fromWork = searchParams ? searchParams.get("fromWork") : null;
  const { data: session } = useSession();
  const [userRole, setUserRole] = useState("NODAL_OFFICER");

  const [activeTab, setActiveTab] = useState<
    "overview" | "corrigenda" | "prebid" | "bidders" | "proceedings" | "award" | "documents" | "audit"
  >("overview");

  // Modals state
  const [corrigendumModalOpen, setCorrigendumModalOpen] = useState(false);
  const [clarificationModalOpen, setClarificationModalOpen] = useState(false);
  const [bidderModalOpen, setBidderModalOpen] = useState(false);
  const [proceedingModalOpen, setProceedingModalOpen] = useState(false);
  const [awardModalOpen, setAwardModalOpen] = useState(false);
  const [documentModalOpen, setDocumentModalOpen] = useState(false);
  const [linkWorkModalOpen, setLinkWorkModalOpen] = useState(false);
  const [linkPackageModalOpen, setLinkPackageModalOpen] = useState(false);

  // Corrigendum form
  const [corrSubject, setCorrSubject] = useState("");
  const [corrDetails, setCorrDetails] = useState("");
  const [corrRevSub, setCorrRevSub] = useState("");
  const [corrRevOpen, setCorrRevOpen] = useState("");
  const [corrDocUrl, setCorrDocUrl] = useState("");
  const [corrUploading, setCorrUploading] = useState(false);

  // Clarification form
  const [clarQuery, setClarQuery] = useState("");
  const [clarRaisedBy, setClarRaisedBy] = useState("");
  const [clarChannel, setClarChannel] = useState("PRE_BID_MEETING");
  const [clarResponse, setClarResponse] = useState("");

  // Bidder form
  const [bidderName, setBidderName] = useState("");
  const [leadPartner, setLeadPartner] = useState("");
  const [isResponsive, setIsResponsive] = useState<boolean>(true);
  const [techScore, setTechScore] = useState("");
  const [techRemarks, setTechRemarks] = useState("");
  const [finAmount, setFinAmount] = useState("");
  const [evalRank, setEvalRank] = useState("");
  const [finRemarks, setFinRemarks] = useState("");

  // Proceeding form
  const [procMeetingType, setProcMeetingType] = useState("TECHNICAL_EVALUATION");
  const [procSummary, setProcSummary] = useState("");
  const [procRecommendations, setProcRecommendations] = useState("");
  const [procApprover, setProcApprover] = useState("Chief Engineer (Procurement) / Committee");
  const [procIsApproved, setProcIsApproved] = useState(false);

  // Award form
  const [awardBidderId, setAwardBidderId] = useState("");
  const [awardValue, setAwardValue] = useState("");
  const [awardDate, setAwardDate] = useState("");
  const [awardLoaRef, setAwardLoaRef] = useState("");
  const [awardApprover, setAwardApprover] = useState("Managing Director / Competent Authority");

  // Document form
  const [docTitle, setDocTitle] = useState("");
  const [docCategory, setDocCategory] = useState("TECH_EVAL_REPORT");
  const [docFileUrl, setDocFileUrl] = useState("");
  const [docUploading, setDocUploading] = useState(false);
  const [docSubmittingParty, setDocSubmittingParty] = useState("");
  const [docSourceChannel, setDocSourceChannel] = useState("OFFICIAL_LETTER");
  const [docIsConfidential, setDocIsConfidential] = useState(true);

  // Link Work & Package state (searchable selects)
  const [inputWorkId, setInputWorkId] = useState("");
  const [inputWorkRemarks, setInputWorkRemarks] = useState("");
  const [inputProjectId, setInputProjectId] = useState("");
  const [availableWorks, setAvailableWorks] = useState<any[]>([]);
  const [loadingWorks, setLoadingWorks] = useState(false);
  const [availableProjects, setAvailableProjects] = useState<any[]>([]);
  const [loadingProjects, setLoadingProjects] = useState(false);

  const loadAvailableWorks = async () => {
    if (availableWorks.length > 0) return;
    setLoadingWorks(true);
    try {
      const res = await fetch("/api/works");
      if (res.ok) {
        const data = await res.json();
        const items = Array.isArray(data) ? data : data.works || [];
        setAvailableWorks(items);
        if (items.length > 0 && !inputWorkId) {
          setInputWorkId(items[0].id);
        }
      }
    } catch (err) {
      console.error("Failed to load works:", err);
    } finally {
      setLoadingWorks(false);
    }
  };

  const loadAvailableProjects = async () => {
    if (availableProjects.length > 0) return;
    setLoadingProjects(true);
    try {
      const res = await fetch("/api/projects");
      if (res.ok) {
        const data = await res.json();
        const items = Array.isArray(data) ? data : data.projects || [];
        setAvailableProjects(items);
        if (items.length > 0 && !inputProjectId) {
          setInputProjectId(items[0].id);
        }
      }
    } catch (err) {
      console.error("Failed to load projects:", err);
    } finally {
      setLoadingProjects(false);
    }
  };

  // Loading state for modal submits
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (session?.user) {
      setUserRole((session.user as any).role || "NODAL_OFFICER");
    }
  }, [session]);

  const { data: tender, isLoading, error, refetch } = useTender(tenderId);
  const updateMutation = useUpdateTender(tenderId);

  if (isLoading) {
    return (
      <div className="p-16 text-center text-slate-400 flex flex-col items-center justify-center gap-2">
        <Loader2 className="w-8 h-8 animate-spin text-[#0d253d]" />
        <span className="text-sm font-medium">Loading procurement records...</span>
      </div>
    );
  }

  if (error || !tender) {
    return (
      <div className="p-12 bg-white rounded-lg border border-slate-200 text-center space-y-4">
        <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
        <h3 className="text-base font-bold text-slate-800">Tender Record Unavailable</h3>
        <p className="text-xs text-slate-500 max-w-md mx-auto">
          {error?.message || "The requested procurement record could not be found or you do not have permission to view it."}
        </p>
        <Link
          href="/tenders"
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#0077b6] text-white text-xs font-semibold rounded-md"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Procurement Register
        </Link>
      </div>
    );
  }

  const isContractor = userRole === "CONTRACTOR";
  const canManage = userRole === "ADMIN" || userRole === "NODAL_OFFICER";

  // Generic action handler
  const handleGenericSubmit = async (
    endpoint: string,
    payload: any,
    closeModal: () => void,
    successMsg: string
  ) => {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/tenders/${tenderId}/${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Action failed");
      toast.success(successMsg);
      closeModal();
      refetch();
    } catch (err: any) {
      toast.error(err.message || "Operation failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Breadcrumb & Actions */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <Link href="/tenders" className="hover:text-[#0d253d] font-medium flex items-center gap-1">
            <ArrowLeft className="w-3 h-3" /> Procurement Register
          </Link>
          <span>/</span>
          <span className="font-semibold text-slate-700 font-mono">{tender.tenderReference}</span>
        </div>
        {fromWork && (
          <Link
            href={`/works/${fromWork}?tab=tenders`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-sky-300 bg-sky-50 text-[#0077b6] hover:bg-sky-100 text-xs font-semibold transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Return to Originating Work</span>
          </Link>
        )}
      </div>

      {/* Persistent Header */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-[#0077b6] text-white flex items-center justify-center shadow-md shadow-blue-500/20 shrink-0 mt-0.5">
              <FileText className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 text-[10px] font-bold tracking-widest uppercase bg-[#0077b6] text-white rounded-full">
                  e-NIT Record
                </span>
                <span className="text-xs font-mono font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-lg border border-slate-200">
                  {tender.nitNumber || tender.tenderReference}
                </span>
                <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-sky-50 text-[#0077b6] border border-sky-200/80">
                  {tender.stage?.replace(/_/g, " ") || tender.status}
                </span>
                <span className="px-2 py-0.5 text-[10px] font-semibold bg-slate-100 text-slate-700 rounded-lg border border-slate-200">
                  {tender.procurementCategory || "WORKS"}
                </span>
              </div>
              <h1 className="text-xl md:text-2xl font-bold tracking-tight text-slate-900 mt-1">
                {tender.title}
              </h1>
              {tender.description && (
                <p className="text-xs text-slate-500 max-w-3xl leading-relaxed">{tender.description}</p>
              )}
            </div>
          </div>

          <div className="flex flex-col items-start md:items-end gap-1.5 shrink-0">
            <div className="text-right">
              <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                Estimated Tender Value
              </span>
              <span className="text-lg font-bold font-mono text-slate-900">
                {tender.estimatedValue ? `₹${tender.estimatedValue.toLocaleString("en-IN")}` : "Not Specified"}
              </span>
            </div>
            {tender.awardedValue && (
              <div className="text-right">
                <span className="text-[10px] font-semibold text-emerald-600 uppercase tracking-wider block">
                  Final Awarded Value
                </span>
                <span className="text-base font-bold font-mono text-emerald-700">
                  ₹{tender.awardedValue.toLocaleString("en-IN")}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Procurement Key Dates Bar */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-3 border-t border-slate-100 text-xs">
          <div>
            <span className="text-slate-400 text-[10px] uppercase block font-semibold">NIT Published</span>
            <span className="font-semibold text-slate-700">
              {tender.publicationDate ? format(new Date(tender.publicationDate), "dd MMM yyyy") : "—"}
            </span>
          </div>
          <div>
            <span className="text-slate-400 text-[10px] uppercase block font-semibold">Pre-Bid Meeting</span>
            <span className="font-semibold text-slate-700">
              {tender.preBidMeetingDate ? format(new Date(tender.preBidMeetingDate), "dd MMM yyyy") : "—"}
            </span>
          </div>
          <div>
            <span className="text-slate-400 text-[10px] uppercase block font-semibold">Bid Submission Closes</span>
            <span className="font-semibold text-slate-700">
              {tender.bidSubmissionEndDate ? format(new Date(tender.bidSubmissionEndDate), "dd MMM yyyy") : "—"}
            </span>
          </div>
          <div>
            <span className="text-slate-400 text-[10px] uppercase block font-semibold">Bid Opening</span>
            <span className="font-semibold text-slate-700">
              {tender.bidOpeningDate ? format(new Date(tender.bidOpeningDate), "dd MMM yyyy") : "—"}
            </span>
          </div>
        </div>
      </div>

      {/* Navigation Tabs - Standardized compact labels per Section 6 */}
      <div className="flex border-b border-slate-200/80 flex-wrap gap-1 text-xs">
        <button
          onClick={() => setActiveTab("overview")}
          className={`px-3.5 py-2 font-semibold transition border-b-2 flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
            activeTab === "overview"
              ? "border-[#0077b6] text-[#0077b6]"
              : "border-transparent text-slate-500 hover:text-slate-700"
          }`}
        >
          <Building2 className="w-3.5 h-3.5" /> Overview ({tender.projects?.length || 0})
        </button>

        <button
          onClick={() => setActiveTab("corrigenda")}
          className={`px-3.5 py-2 font-semibold transition border-b-2 flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
            activeTab === "corrigenda"
              ? "border-[#0077b6] text-[#0077b6]"
              : "border-transparent text-slate-500 hover:text-slate-700"
          }`}
        >
          <Clock className="w-3.5 h-3.5" /> Corrigenda ({tender.corrigenda?.length || 0})
        </button>

        <button
          onClick={() => setActiveTab("prebid")}
          className={`px-3.5 py-2 font-semibold transition border-b-2 flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
            activeTab === "prebid"
              ? "border-[#0077b6] text-[#0077b6]"
              : "border-transparent text-slate-500 hover:text-slate-700"
          }`}
        >
          <FileText className="w-3.5 h-3.5" /> Clarifications ({tender.clarifications?.length || 0})
        </button>

        {!isContractor && (
          <button
            onClick={() => setActiveTab("bidders")}
            className={`px-3.5 py-2 font-semibold transition border-b-2 flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeTab === "bidders"
                ? "border-[#0077b6] text-[#0077b6]"
                : "border-transparent text-slate-500 hover:text-slate-700"
            }`}
          >
            <Users className="w-3.5 h-3.5" /> Bidders ({tender.bidders?.length || 0})
          </button>
        )}

        {!isContractor && (
          <button
            onClick={() => setActiveTab("proceedings")}
            className={`px-3.5 py-2 font-semibold transition border-b-2 flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeTab === "proceedings"
                ? "border-[#0077b6] text-[#0077b6]"
                : "border-transparent text-slate-500 hover:text-slate-700"
            }`}
          >
            <FileCheck className="w-3.5 h-3.5" /> Proceedings ({tender.committeeProceedings?.length || 0})
          </button>
        )}

        <button
          onClick={() => setActiveTab("award")}
          className={`px-3.5 py-2 font-semibold transition border-b-2 flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
            activeTab === "award"
              ? "border-[#0077b6] text-[#0077b6]"
              : "border-transparent text-slate-500 hover:text-slate-700"
          }`}
        >
          <Award className="w-3.5 h-3.5" /> Award
        </button>

        <button
          onClick={() => setActiveTab("documents")}
          className={`px-3.5 py-2 font-semibold transition border-b-2 flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
            activeTab === "documents"
              ? "border-[#0077b6] text-[#0077b6]"
              : "border-transparent text-slate-500 hover:text-slate-700"
          }`}
        >
          <FileText className="w-3.5 h-3.5" /> Documents ({tender.documents?.length || 0})
        </button>

        {!isContractor && (
          <button
            onClick={() => setActiveTab("audit")}
            className={`px-3.5 py-2 font-semibold transition border-b-2 flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeTab === "audit"
                ? "border-[#0077b6] text-[#0077b6]"
                : "border-transparent text-slate-500 hover:text-slate-700"
            }`}
          >
            <History className="w-3.5 h-3.5" /> Audit
          </button>
        )}
      </div>

      {/* TAB 1: OVERVIEW & WORKS/PACKAGES */}
      {activeTab === "overview" && (
        <div className="space-y-6">
          {/* Associated Works Section (Consolidated Procurement) */}
          <div className="bg-white rounded-lg border border-slate-200 shadow-sm p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#0d253d] flex items-center gap-2">
                  <Briefcase className="w-4 h-4 text-slate-600" />
                  Associated Works ({tender.workLinks?.length || 0})
                </h3>
                <p className="text-xs text-slate-500">
                  Works covered under this consolidated procurement exercise. One tender can span multiple Works without duplication.
                </p>
              </div>
              {canManage && (
                <button
                  onClick={() => {
                    loadAvailableWorks();
                    setLinkWorkModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0077b6] text-white text-xs font-semibold rounded-md hover:bg-[#00669e] transition shadow-sm cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Link Additional Work
                </button>
              )}
            </div>

            {(!tender.workLinks || tender.workLinks.length === 0) ? (
              <div className="p-6 bg-slate-50 rounded-lg text-center text-xs text-slate-400">
                No Work undertakings linked to this procurement yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {tender.workLinks.map((wl) => (
                  <div
                    key={wl.id}
                    className="p-4 rounded-lg border border-slate-200 bg-slate-50/50 hover:bg-slate-50 transition flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-mono text-xs font-bold text-[#0d253d]">
                          {wl.work.workReference}
                        </span>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-blue-100 text-blue-800">
                          {wl.work.status}
                        </span>
                      </div>
                      <h4 className="text-xs font-bold text-slate-800 line-clamp-1">{wl.work.title}</h4>
                      <div className="text-[11px] text-slate-500 mt-1">
                        Owning Unit: <span className="font-medium text-slate-700">{wl.work.owningUnit?.name || "Corporate"}</span>
                      </div>
                      {wl.allocationRemarks && (
                        <div className="text-[10px] text-slate-400 italic mt-1">
                          Remarks: {wl.allocationRemarks}
                        </div>
                      )}
                    </div>
                    <div className="pt-3 mt-3 border-t border-slate-200 flex items-center justify-between">
                      <span className="text-[11px] font-mono text-slate-600">
                        Est: {wl.work.approvedEstimate ? `₹${wl.work.approvedEstimate.toLocaleString("en-IN")}` : "N/A"}
                      </span>
                      <Link
                        href={`/works/${wl.work.id}`}
                        className="text-xs font-semibold text-[#0d253d] hover:underline inline-flex items-center gap-1"
                      >
                        Open Work <ArrowRight className="w-3 h-3" />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Awarded Contract Packages Section */}
          <div className="bg-white rounded-lg border border-slate-200 shadow-sm p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#0d253d] flex items-center gap-2">
                  <Layers className="w-4 h-4 text-emerald-600" />
                  Awarded Contract Packages ({tender.projects?.length || 0})
                </h3>
                <p className="text-xs text-slate-500">
                  Resulting awarded execution packages from this tender. Displays individual package values and assigned contractor firms.
                </p>
              </div>
              {canManage && (
                <button
                  onClick={() => {
                    loadAvailableProjects();
                    setLinkPackageModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-700 text-white text-xs font-semibold rounded-md hover:bg-emerald-800 transition shadow-sm cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Link Awarded Package
                </button>
              )}
            </div>

            {(!tender.projects || tender.projects.length === 0) ? (
              <div className="p-6 bg-slate-50 rounded-lg text-center text-xs text-slate-400">
                No contract packages linked to this tender yet. Packages will be linked upon contract award.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {tender.projects.map((pkg) => (
                  <div
                    key={pkg.id}
                    className="p-4 rounded-lg border border-slate-200 bg-white hover:border-slate-300 transition flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-mono text-xs font-bold text-[#0d253d]">{pkg.code}</span>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                          {pkg.status}
                        </span>
                      </div>
                      <h4 className="text-xs font-bold text-slate-800 line-clamp-1">{pkg.title}</h4>
                      <div className="text-[11px] text-slate-500 mt-1">
                        Contractor: <span className="font-medium text-slate-700">{pkg.company?.name || "Pending Formation"}</span>
                      </div>
                    </div>
                    <div className="pt-3 mt-3 border-t border-slate-100 flex items-center justify-between">
                      <span className="text-xs font-mono font-bold text-emerald-700">
                        Value: ₹{pkg.contractValue?.toLocaleString("en-IN") || "0"}
                      </span>
                      <Link
                        href={`/projects/${pkg.id}`}
                        className="text-xs font-semibold text-[#0d253d] hover:underline inline-flex items-center gap-1"
                      >
                        Package Details <ExternalLink className="w-3 h-3" />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: CORRIGENDA & ADDENDA */}
      {activeTab === "corrigenda" && (
        <div className="bg-white rounded-lg border border-slate-200 shadow-sm p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#0d253d]">Corrigenda & Addenda Ledger</h3>
              <p className="text-xs text-slate-500">
                Official sequential corrigenda modifying tender conditions, scope, submission dates or bid opening dates.
              </p>
            </div>
            {canManage && (
              <button
                onClick={() => setCorrigendumModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0077b6] text-white text-xs font-semibold rounded-md hover:bg-[#00669e] transition shadow-sm"
              >
                <Plus className="w-3.5 h-3.5" /> Issue Sequential Corrigendum
              </button>
            )}
          </div>

          {(!tender.corrigenda || tender.corrigenda.length === 0) ? (
            <div className="p-8 text-center text-slate-400 text-xs">
              No corrigenda issued for this tender. Original e-NIT conditions apply.
            </div>
          ) : (
            <div className="space-y-3">
              {tender.corrigenda.map((corr) => (
                <div
                  key={corr.id}
                  className="p-4 rounded-lg border border-slate-200 bg-slate-50/50 hover:bg-slate-50 transition space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="px-2 py-0.5 text-xs font-bold bg-[#0077b6] text-white rounded">
                      Corrigendum No. {corr.corrigendumNumber}
                    </span>
                    <span className="text-xs text-slate-400 font-medium">
                      Issued: {format(new Date(corr.issueDate), "dd MMM yyyy")}
                    </span>
                  </div>
                  <h4 className="text-xs font-bold text-slate-800">{corr.subject}</h4>
                  {corr.details && <p className="text-xs text-slate-600 whitespace-pre-wrap">{corr.details}</p>}
                  
                  {(corr.revisedSubmissionDate || corr.revisedOpeningDate || corr.documentUrl) && (
                    <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center gap-4 text-xs text-slate-600">
                      {corr.revisedSubmissionDate && (
                        <span>
                          <strong className="text-slate-800">Extended Submission:</strong>{" "}
                          {format(new Date(corr.revisedSubmissionDate), "dd MMM yyyy")}
                        </span>
                      )}
                      {corr.revisedOpeningDate && (
                        <span>
                          <strong className="text-slate-800">Revised Opening:</strong>{" "}
                          {format(new Date(corr.revisedOpeningDate), "dd MMM yyyy")}
                        </span>
                      )}
                      {corr.documentUrl && (
                        <a
                          href={corr.documentUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-blue-600 hover:underline inline-flex items-center gap-1 font-medium"
                        >
                          <Download className="w-3 h-3" /> Corrigendum Document
                        </a>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: PRE-BID & CLARIFICATIONS */}
      {activeTab === "prebid" && (
        <div className="bg-white rounded-lg border border-slate-200 shadow-sm p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#0d253d]">Pre-Bid Meeting & Clarifications</h3>
              <p className="text-xs text-slate-500">
                Traceable ledger of queries submitted by prospective bidders and official JKSPDC responses.
              </p>
            </div>
            {canManage && (
              <button
                onClick={() => setClarificationModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0077b6] text-white text-xs font-semibold rounded-md hover:bg-[#00669e] transition shadow-sm"
              >
                <Plus className="w-3.5 h-3.5" /> Record Bidder Query / Clarification
              </button>
            )}
          </div>

          {/* Meeting Venue Info */}
          <div className="p-3 bg-blue-50/60 border border-blue-200 rounded-lg text-xs text-blue-900 flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="font-bold">Scheduled Pre-Bid Meeting:</span>{" "}
              {tender.preBidMeetingDate ? format(new Date(tender.preBidMeetingDate), "dd MMM yyyy") : "Not scheduled"}
            </div>
            {tender.preBidMeetingVenue && (
              <div>
                <span className="font-bold">Venue:</span> {tender.preBidMeetingVenue}
              </div>
            )}
          </div>

          {(!tender.clarifications || tender.clarifications.length === 0) ? (
            <div className="p-8 text-center text-slate-400 text-xs">
              No bidder queries or pre-bid clarifications recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold text-[10px] uppercase">
                    <th className="py-2.5 px-3 w-16">Query #</th>
                    <th className="py-2.5 px-3">Submitting Party</th>
                    <th className="py-2.5 px-3">Channel</th>
                    <th className="py-2.5 px-3">Query Text</th>
                    <th className="py-2.5 px-3">JKSPDC Response / Clarification</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {tender.clarifications.map((clar) => (
                    <tr key={clar.id} className="hover:bg-slate-50/50">
                      <td className="py-2.5 px-3 font-bold font-mono text-slate-700">Q#{clar.queryNumber}</td>
                      <td className="py-2.5 px-3 font-semibold text-slate-800">{clar.raisedBy}</td>
                      <td className="py-2.5 px-3">
                        <span className="px-1.5 py-0.5 text-[10px] bg-slate-100 text-slate-600 rounded">
                          {clar.sourceChannel}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">
                        {clar.queryText?.trim() ? clar.queryText : <span className="text-slate-400 italic">No query text recorded</span>}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-emerald-800">
                        {clar.response ? clar.response : <span className="text-slate-400 italic">Pending Response</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: BIDDERS & EVALUATION (RESTRICTED TO STAFF) */}
      {activeTab === "bidders" && !isContractor && (
        <div className="bg-white rounded-lg border border-slate-200 shadow-sm p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#0d253d]">Bidder Scrutiny & Comparative Statement</h3>
              <p className="text-xs text-slate-500">
                Technical evaluation (responsiveness/scores) and financial bid opening comparative statement.
              </p>
            </div>
            {canManage && (
              <button
                onClick={() => setBidderModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0077b6] text-white text-xs font-semibold rounded-md hover:bg-[#00669e] transition shadow-sm"
              >
                <Plus className="w-3.5 h-3.5" /> Record / Evaluate Bidder
              </button>
            )}
          </div>

          {(!tender.bidders || tender.bidders.length === 0) ? (
            <div className="p-8 text-center text-slate-400 text-xs">
              No bidders recorded for this tender yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold text-[10px] uppercase">
                    <th className="py-2.5 px-3">Rank</th>
                    <th className="py-2.5 px-3">Bidder / Consortium</th>
                    <th className="py-2.5 px-3">Technical Scrutiny</th>
                    <th className="py-2.5 px-3">Score</th>
                    <th className="py-2.5 px-3">Financial Bid (₹)</th>
                    <th className="py-2.5 px-3">Award Status</th>
                    <th className="py-2.5 px-3">Evaluation Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {tender.bidders.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50/50">
                      <td className="py-2.5 px-3">
                        {b.evaluatedRank ? (
                          <span
                            className={`px-2 py-0.5 rounded font-bold font-mono text-xs ${
                              b.evaluatedRank === "L1"
                                ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                                : "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {b.evaluatedRank}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-slate-800">{b.bidderName}</div>
                        {b.leadPartner && (
                          <div className="text-[10px] text-slate-500">Lead: {b.leadPartner}</div>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        {b.isTechnicalResponsive === true ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                            <Check className="w-3.5 h-3.5" /> Responsive
                          </span>
                        ) : b.isTechnicalResponsive === false ? (
                          <span className="inline-flex items-center gap-1 text-rose-600 font-semibold">
                            <XCircle className="w-3.5 h-3.5" /> Non-Responsive
                          </span>
                        ) : (
                          <span className="text-slate-400">Under Scrutiny</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-mono">{b.technicalScore ?? "—"}</td>
                      <td className="py-2.5 px-3 font-mono font-bold text-slate-800">
                        {b.financialBidAmount ? `₹${b.financialBidAmount.toLocaleString("en-IN")}` : "—"}
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                            b.awardStatus === "AWARDED"
                              ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                              : b.awardStatus === "RECOMMENDED"
                              ? "bg-purple-100 text-purple-800"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {b.awardStatus}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 text-[11px] max-w-xs">
                        {b.technicalEvaluationRemarks || b.financialEvaluationRemarks || "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: COMMITTEE PROCEEDINGS (RESTRICTED TO STAFF) */}
      {activeTab === "proceedings" && !isContractor && (
        <div className="bg-white rounded-lg border border-slate-200 shadow-sm p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#0d253d]">Committee Proceedings & Recommendations</h3>
              <p className="text-xs text-slate-500">
                Official minutes and recommendations of the Tender Opening Committee and Evaluation Committee.
              </p>
            </div>
            {canManage && (
              <button
                onClick={() => setProceedingModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0077b6] text-white text-xs font-semibold rounded-md hover:bg-[#00669e] transition shadow-sm"
              >
                <Plus className="w-3.5 h-3.5" /> Record Committee Proceeding
              </button>
            )}
          </div>

          {(!tender.committeeProceedings || tender.committeeProceedings.length === 0) ? (
            <div className="p-8 text-center text-slate-400 text-xs">
              No committee proceedings recorded for this tender.
            </div>
          ) : (
            <div className="space-y-3">
              {tender.committeeProceedings.map((cp) => (
                <div
                  key={cp.id}
                  className="p-4 rounded-lg border border-slate-200 bg-slate-50/50 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="px-2 py-0.5 text-xs font-bold rounded bg-purple-100 text-purple-800 border border-purple-200">
                      {cp.meetingType.replace(/_/g, " ")}
                    </span>
                    <span className="text-xs text-slate-400">
                      Meeting Date: {format(new Date(cp.meetingDate), "dd MMM yyyy")}
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 whitespace-pre-wrap">{cp.proceedingsSummary}</p>
                  {cp.recommendations && (
                    <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded text-xs text-emerald-900 font-medium">
                      <strong>Recommendation:</strong> {cp.recommendations}
                    </div>
                  )}
                  <div className="flex items-center justify-between text-[11px] text-slate-500 pt-2 border-t border-slate-200">
                    <span>
                      Approver / Chair: <strong className="text-slate-700">{cp.approverDesignation || "Committee"}</strong>
                    </span>
                    <span className={cp.isApproved ? "text-emerald-700 font-bold" : "text-amber-700 font-medium"}>
                      {cp.isApproved ? "✓ Formally Approved" : "Pending Signoff"}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 6: CONTRACT AWARD */}
      {activeTab === "award" && (
        <div className="bg-white rounded-lg border border-slate-200 shadow-sm p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#0d253d]">Contract Award Outcome</h3>
              <p className="text-xs text-slate-500">
                Final contract award determination, approved bidder, LOA reference, and financial award figures.
              </p>
            </div>
            {canManage && tender.stage !== "AWARDED" && (
              <button
                onClick={() => setAwardModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-700 text-white text-xs font-semibold rounded-md hover:bg-emerald-800 transition shadow-sm"
              >
                <Award className="w-3.5 h-3.5" /> Record Award Decision
              </button>
            )}
          </div>

          {tender.stage === "AWARDED" || tender.status === "AWARDED" ? (
            <div className="p-5 bg-emerald-50 border border-emerald-200 rounded-lg space-y-3">
              <div className="flex items-center gap-2 text-emerald-800 font-bold text-sm">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                Procurement Successfully Awarded
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs pt-2">
                <div>
                  <span className="text-emerald-700/80 block uppercase text-[10px] font-semibold">Winning Contractor / Consortium</span>
                  <span className="font-bold text-slate-800 text-sm">{tender.winningBidderName || "Awarded Firm"}</span>
                </div>
                <div>
                  <span className="text-emerald-700/80 block uppercase text-[10px] font-semibold">Awarded Value (₹)</span>
                  <span className="font-mono font-bold text-slate-800 text-sm">
                    {tender.awardedValue ? `₹${tender.awardedValue.toLocaleString("en-IN")}` : "N/A"}
                  </span>
                </div>
                <div>
                  <span className="text-emerald-700/80 block uppercase text-[10px] font-semibold">Award Date</span>
                  <span className="font-medium text-slate-800 text-sm">
                    {tender.awardedDate ? format(new Date(tender.awardedDate), "dd MMM yyyy") : "Recorded"}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-8 text-center text-slate-400 text-xs">
              This tender is currently in stage: <strong className="text-slate-700">{tender.stage}</strong>. Contract award has not yet been recorded.
            </div>
          )}
        </div>
      )}

      {/* TAB 7: PROCUREMENT DOCUMENTS */}
      {activeTab === "documents" && (
        <div className="bg-white rounded-lg border border-slate-200 shadow-sm p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#0d253d]">Procurement Documents & Correspondence</h3>
              <p className="text-xs text-slate-500">
                Institutional documents repository with recorded submitting party, source channel, document date, and staff verification.
              </p>
            </div>
            {canManage && (
              <button
                onClick={() => setDocumentModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0077b6] text-white text-xs font-semibold rounded-md hover:bg-[#00669e] transition shadow-sm"
              >
                <Plus className="w-3.5 h-3.5" /> Attach Document
              </button>
            )}
          </div>

          {(!tender.documents || tender.documents.length === 0) ? (
            <div className="p-8 text-center text-slate-400 text-xs">
              No procurement documents attached.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold text-[10px] uppercase">
                    <th className="py-2.5 px-3">Title & Classification</th>
                    <th className="py-2.5 px-3">Category</th>
                    <th className="py-2.5 px-3">Submitting Party</th>
                    <th className="py-2.5 px-3">Source Channel</th>
                    <th className="py-2.5 px-3">Document Date</th>
                    <th className="py-2.5 px-3">Recorded By</th>
                    <th className="py-2.5 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {tender.documents.map((doc) => (
                    <tr key={doc.id} className="hover:bg-slate-50/50">
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-slate-800">{doc.title}</div>
                        {doc.isConfidential ? (
                          <span className="inline-flex items-center gap-1 text-[10px] text-amber-700 font-medium">
                            <Shield className="w-3 h-3 text-amber-600" /> Internal Confidential
                          </span>
                        ) : (
                          <span className="text-[10px] text-slate-400">Public Document</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-700">
                          {doc.category}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">{doc.submittingParty || "JKSPDC Internal"}</td>
                      <td className="py-2.5 px-3 text-slate-600">{doc.sourceChannel || "Official Channel"}</td>
                      <td className="py-2.5 px-3 text-slate-700">
                        {doc.documentDate ? format(new Date(doc.documentDate), "dd MMM yyyy") : "—"}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600">
                        {doc.uploadedBy?.name || "Staff"}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <a
                          href={doc.fileUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[#0d253d] hover:underline font-semibold"
                        >
                          <Download className="w-3 h-3" /> View
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 8: AUDIT TRAIL (RESTRICTED TO STAFF) */}
      {activeTab === "audit" && !isContractor && (
        <div className="bg-white rounded-lg border border-slate-200 shadow-sm p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#0d253d]">Durable Audit Ledger</h3>
              <p className="text-xs text-slate-500">
                Immutable chronological event trail tracking all procurement operations and actor attributions.
              </p>
            </div>
          </div>

          {(!tender.auditEvents || tender.auditEvents.length === 0) ? (
            <div className="p-8 text-center text-slate-400 text-xs">No audit events recorded.</div>
          ) : (
            <div className="space-y-2">
              {tender.auditEvents.map((evt) => (
                <div
                  key={evt.id}
                  className="p-3 bg-slate-50 rounded border border-slate-200 text-xs flex flex-col md:flex-row md:items-center justify-between gap-2"
                >
                  <div>
                    <span className="font-semibold text-slate-800">{evt.summary}</span>
                    <span className="text-[10px] text-slate-400 block mt-0.5">
                      Event: <strong className="text-slate-600 font-mono">{evt.eventType}</strong> by {evt.actorNameSnapshot}
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-400 font-mono shrink-0">
                    {format(new Date(evt.timestamp), "dd MMM yyyy HH:mm:ss")}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* MODAL 1: Corrigendum */}
      {corrigendumModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl border border-slate-200 max-w-lg w-full p-6">
            <h3 className="text-base font-bold text-[#0d253d] mb-1">Issue Sequential Corrigendum</h3>
            <p className="text-xs text-slate-500 mb-4">
              Numbering will be automatically assigned sequentially (Corrigendum No. {(tender.corrigenda?.length || 0) + 1}).
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleGenericSubmit(
                  "corrigenda",
                  {
                    subject: corrSubject,
                    details: corrDetails,
                    revisedSubmissionDate: corrRevSub || null,
                    revisedOpeningDate: corrRevOpen || null,
                    documentUrl: corrDocUrl || null,
                  },
                  () => {
                    setCorrigendumModalOpen(false);
                    setCorrSubject("");
                    setCorrDetails("");
                    setCorrRevSub("");
                    setCorrRevOpen("");
                    setCorrDocUrl("");
                  },
                  "Corrigendum issued successfully!"
                );
              }}
              className="space-y-3 text-xs"
            >
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Subject / Amendment Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Extension of Bid Submission and Opening Dates"
                  value={corrSubject}
                  onChange={(e) => setCorrSubject(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-[#0d253d]"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Amendment Details / Text</label>
                <textarea
                  rows={3}
                  placeholder="Specific modifications to clauses, terms or specifications..."
                  value={corrDetails}
                  onChange={(e) => setCorrDetails(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-[#0d253d]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Revised Submission Date</label>
                  <input
                    type="date"
                    value={corrRevSub}
                    onChange={(e) => setCorrRevSub(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-[#0d253d]"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Revised Opening Date</label>
                  <input
                    type="date"
                    value={corrRevOpen}
                    onChange={(e) => setCorrRevOpen(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-[#0d253d]"
                  />
                </div>
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Attachment File (PDF, Image, Doc)</label>
                <div className="flex items-center gap-2">
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
                    disabled={corrUploading}
                    onChange={async (e) => {
                      if (e.target.files && e.target.files[0]) {
                        const file = e.target.files[0];
                        setCorrUploading(true);
                        try {
                          const fd = new FormData();
                          fd.append("file", file);
                          fd.append("category", "TENDER_CORRIGENDUM");
                          fd.append("title", `Corrigendum Attachment (${file.name})`);
                          const res = await fetch("/api/upload", { method: "POST", body: fd });
                          if (res.ok) {
                            const data = await res.json();
                            setCorrDocUrl(data.fileUrl);
                          }
                        } catch (err) {
                          console.error(err);
                        } finally {
                          setCorrUploading(false);
                        }
                      }
                    }}
                    className="w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-[#0077b6] hover:file:bg-blue-100 border border-slate-200 rounded-lg p-1.5 cursor-pointer"
                  />
                </div>
                {corrUploading && (
                  <p className="text-[11px] text-[#0077b6] flex items-center gap-1 mt-1 font-medium">
                    <Loader2 className="w-3 h-3 animate-spin" /> Uploading attachment...
                  </p>
                )}
                {corrDocUrl && !corrUploading && (
                  <p className="text-[11px] text-emerald-700 flex items-center gap-1 mt-1 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    Attached: <a href={corrDocUrl} target="_blank" rel="noreferrer" className="underline font-mono">{corrDocUrl}</a>
                  </p>
                )}
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setCorrigendumModalOpen(false)}
                  className="px-3 py-1.5 text-slate-600 hover:bg-slate-100 rounded font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-[#0077b6] text-white font-semibold rounded hover:bg-[#00669e] disabled:opacity-50"
                >
                  {submitting ? "Issuing..." : "Issue Corrigendum"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Clarification */}
      {clarificationModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl border border-slate-200 max-w-lg w-full p-6">
            <h3 className="text-base font-bold text-[#0d253d] mb-1">Record Bidder Query / Clarification</h3>
            <p className="text-xs text-slate-500 mb-4">
              Traceable record of pre-bid query and official JKSPDC clarification response.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleGenericSubmit(
                  "clarifications",
                  {
                    raisedBy: clarRaisedBy,
                    sourceChannel: clarChannel,
                    queryText: clarQuery,
                    response: clarResponse || null,
                  },
                  () => {
                    setClarificationModalOpen(false);
                    setClarRaisedBy("");
                    setClarQuery("");
                    setClarResponse("");
                  },
                  "Clarification query recorded successfully!"
                );
              }}
              className="space-y-3 text-xs"
            >
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Submitting Bidder / Party *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. M/s Larsen & Toubro / Bidder Representative"
                  value={clarRaisedBy}
                  onChange={(e) => setClarRaisedBy(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-[#0d253d]"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Submission Channel</label>
                <Select
                  value={clarChannel}
                  onValueChange={(val) => setClarChannel(val)}
                  triggerClassName="py-2 text-xs rounded-lg"
                  options={[
                    { value: "PRE_BID_MEETING", label: "Pre-Bid Meeting" },
                    { value: "OFFICIAL_LETTER", label: "Official Letter / Representation" },
                    { value: "EMAIL", label: "Email Submission" },
                    { value: "PORTAL", label: "e-Procurement Portal" },
                  ]}
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Query / Clarification Requested *</label>
                <textarea
                  rows={3}
                  required
                  placeholder="Exact text or question regarding specifications, eligibility or commercial terms..."
                  value={clarQuery}
                  onChange={(e) => setClarQuery(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-[#0d253d]"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Official JKSPDC Clarification / Response</label>
                <textarea
                  rows={3}
                  placeholder="Approved reply or reference to governing tender clause..."
                  value={clarResponse}
                  onChange={(e) => setClarResponse(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-[#0d253d]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setClarificationModalOpen(false)}
                  className="px-3 py-1.5 text-slate-600 hover:bg-slate-100 rounded font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-[#0077b6] text-white font-semibold rounded hover:bg-[#00669e] disabled:opacity-50"
                >
                  {submitting ? "Saving..." : "Record Clarification"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: Bidder Evaluation */}
      {bidderModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl border border-slate-200 max-w-lg w-full p-6">
            <h3 className="text-base font-bold text-[#0d253d] mb-1">Record Bidder Evaluation</h3>
            <p className="text-xs text-slate-500 mb-4">
              Enter technical evaluation outcome, responsiveness, and opened financial bid amount.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleGenericSubmit(
                  "bidders",
                  {
                    bidderName,
                    leadPartner: leadPartner || null,
                    isTechnicalResponsive: isResponsive,
                    technicalScore: techScore || null,
                    technicalEvaluationRemarks: techRemarks || null,
                    financialBidAmount: finAmount || null,
                    evaluatedRank: evalRank || null,
                    financialEvaluationRemarks: finRemarks || null,
                  },
                  () => {
                    setBidderModalOpen(false);
                    setBidderName("");
                    setLeadPartner("");
                    setTechScore("");
                    setTechRemarks("");
                    setFinAmount("");
                    setEvalRank("");
                    setFinRemarks("");
                  },
                  "Bidder evaluation recorded successfully!"
                );
              }}
              className="space-y-3 text-xs"
            >
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Bidder / Consortium Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. M/s Voith Hydro Pvt Ltd"
                    value={bidderName}
                    onChange={(e) => setBidderName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-[#0d253d]"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Lead Partner (if JV)</label>
                  <input
                    type="text"
                    placeholder="e.g. Voith Hydro GmbH"
                    value={leadPartner}
                    onChange={(e) => setLeadPartner(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-[#0d253d]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Technical Scrutiny</label>
                  <Select
                    value={isResponsive ? "true" : "false"}
                    onValueChange={(val) => setIsResponsive(val === "true")}
                    triggerClassName="py-2 text-xs rounded-lg font-medium"
                    options={[
                      { value: "true", label: "✓ Technically Responsive" },
                      { value: "false", label: "✗ Non-Responsive (Rejected)" },
                    ]}
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Technical Score / Marks</label>
                  <input
                    type="number"
                    step="0.1"
                    placeholder="e.g. 88.5"
                    value={techScore}
                    onChange={(e) => setTechScore(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-[#0d253d]"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Technical Evaluation Remarks</label>
                <input
                  type="text"
                  placeholder="e.g. Meets turnover, experience in 3x150MW projects, valid EPF & GST"
                  value={techRemarks}
                  onChange={(e) => setTechRemarks(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-[#0d253d]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Financial Bid Amount (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="e.g. 48500000"
                    value={finAmount}
                    onChange={(e) => setFinAmount(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-[#0d253d]"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Evaluated Rank</label>
                  <input
                    type="text"
                    placeholder="e.g. L1, L2, L3"
                    value={evalRank}
                    onChange={(e) => setEvalRank(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-[#0d253d]"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Financial Remarks</label>
                <input
                  type="text"
                  placeholder="e.g. Lowest responsive tenderer (L1), 3.2% below approved estimate"
                  value={finRemarks}
                  onChange={(e) => setFinRemarks(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-[#0d253d]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setBidderModalOpen(false)}
                  className="px-3 py-1.5 text-slate-600 hover:bg-slate-100 rounded font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-[#0077b6] text-white font-semibold rounded hover:bg-[#00669e] disabled:opacity-50"
                >
                  {submitting ? "Saving..." : "Save Bidder Evaluation"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 4: Committee Proceeding */}
      {proceedingModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl border border-slate-200 max-w-lg w-full p-6">
            <h3 className="text-base font-bold text-[#0d253d] mb-1">Record Committee Proceeding</h3>
            <p className="text-xs text-slate-500 mb-4">
              Enter official minutes, recommendations and approvals of the procurement committee.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleGenericSubmit(
                  "proceedings",
                  {
                    meetingType: procMeetingType,
                    proceedingsSummary: procSummary,
                    recommendations: procRecommendations,
                    approverDesignation: procApprover,
                    isApproved: procIsApproved,
                  },
                  () => {
                    setProceedingModalOpen(false);
                    setProcSummary("");
                    setProcRecommendations("");
                  },
                  "Committee proceeding recorded successfully!"
                );
              }}
              className="space-y-3 text-xs"
            >
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Committee Meeting Type</label>
                <Select
                  value={procMeetingType}
                  onValueChange={(val) => setProcMeetingType(val)}
                  triggerClassName="py-2 text-xs rounded-lg font-medium"
                  options={[
                    { value: "TECHNICAL_EVALUATION", label: "Technical Evaluation Committee" },
                    { value: "FINANCIAL_EVALUATION", label: "Financial Bid Opening & Scrutiny" },
                    { value: "AWARD_RECOMMENDATION", label: "Tender Committee Award Recommendation" },
                    { value: "PRE_BID", label: "Pre-Bid Meeting Proceedings" },
                    { value: "SCRUTINY", label: "Preliminary Scrutiny Committee" },
                  ]}
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Proceedings Summary *</label>
                <textarea
                  rows={3}
                  required
                  placeholder="Key deliberations, committee members present, bids examined..."
                  value={procSummary}
                  onChange={(e) => setProcSummary(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-[#0d253d]"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Committee Recommendations</label>
                <textarea
                  rows={2}
                  placeholder="Specific recommendation to competent authority (e.g. Recommend award to L1 bidder)..."
                  value={procRecommendations}
                  onChange={(e) => setProcRecommendations(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-[#0d253d]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Approver Designation</label>
                  <input
                    type="text"
                    value={procApprover}
                    onChange={(e) => setProcApprover(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-[#0d253d]"
                  />
                </div>
                <div className="flex items-center gap-2 pt-6">
                  <input
                    type="checkbox"
                    id="procApproved"
                    checked={procIsApproved}
                    onChange={(e) => setProcIsApproved(e.target.checked)}
                    className="rounded text-[#0d253d]"
                  />
                  <label htmlFor="procApproved" className="font-semibold text-slate-700">
                    Formally Approved
                  </label>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setProceedingModalOpen(false)}
                  className="px-3 py-1.5 text-slate-600 hover:bg-slate-100 rounded font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-[#0077b6] text-white font-semibold rounded hover:bg-[#00669e] disabled:opacity-50"
                >
                  {submitting ? "Saving..." : "Record Proceeding"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 5: Award Contract */}
      {awardModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl border border-slate-200 max-w-lg w-full p-6">
            <h3 className="text-base font-bold text-[#0d253d] mb-1">Record Contract Award Decision</h3>
            <p className="text-xs text-slate-500 mb-4">
              Authorized determination of procurement outcome, final contract value and issuance of LOA.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleGenericSubmit(
                  "award",
                  {
                    winningBidderId: awardBidderId || null,
                    awardedValue: awardValue,
                    awardedDate: awardDate || null,
                    loaReference: awardLoaRef,
                    approverDesignation: awardApprover,
                  },
                  () => {
                    setAwardModalOpen(false);
                    setAwardBidderId("");
                    setAwardValue("");
                    setAwardDate("");
                    setAwardLoaRef("");
                  },
                  "Contract Award recorded successfully!"
                );
              }}
              className="space-y-3 text-xs"
            >
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Select Winning Bidder *</label>
                <Select
                  required
                  value={awardBidderId}
                  placeholder="Select evaluated bidder..."
                  onValueChange={(val) => {
                    setAwardBidderId(val);
                    const b = tender.bidders?.find((item) => item.id === val);
                    if (b?.financialBidAmount) setAwardValue(String(b.financialBidAmount));
                  }}
                  triggerClassName="py-2 text-xs rounded-lg font-medium"
                  options={[
                    { value: "", label: "Select evaluated bidder..." },
                    ...(tender.bidders?.map((b) => ({
                      value: b.id,
                      label: `${b.evaluatedRank ? `[${b.evaluatedRank}] ` : ""}${b.bidderName} (₹${b.financialBidAmount?.toLocaleString("en-IN") || "—"})`,
                    })) || []),
                  ]}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Final Award Value (₹) *</label>
                  <input
                    type="number"
                    required
                    step="0.01"
                    placeholder="e.g. 48500000"
                    value={awardValue}
                    onChange={(e) => setAwardValue(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-[#0d253d]"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Award Date</label>
                  <input
                    type="date"
                    value={awardDate}
                    onChange={(e) => setAwardDate(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-[#0d253d]"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">LOA / Letter of Award Reference</label>
                <input
                  type="text"
                  placeholder="e.g. JKSPDC/MD/LOA/2026/108"
                  value={awardLoaRef}
                  onChange={(e) => setAwardLoaRef(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-[#0d253d]"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Statutory Approver Designation</label>
                <input
                  type="text"
                  value={awardApprover}
                  onChange={(e) => setAwardApprover(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-[#0d253d]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setAwardModalOpen(false)}
                  className="px-3 py-1.5 text-slate-600 hover:bg-slate-100 rounded font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-emerald-700 text-white font-semibold rounded hover:bg-emerald-800 disabled:opacity-50"
                >
                  {submitting ? "Awarding..." : "Formally Award Contract"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 6: Document Attachment */}
      {documentModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl border border-slate-200 max-w-lg w-full p-6">
            <h3 className="text-base font-bold text-[#0d253d] mb-1">Attach Procurement Document</h3>
            <p className="text-xs text-slate-500 mb-4">
              Record document provenance, actual submitting party, source channel and confidential access flag.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleGenericSubmit(
                  "documents",
                  {
                    title: docTitle,
                    category: docCategory,
                    fileUrl: docFileUrl,
                    submittingParty: docSubmittingParty || null,
                    sourceChannel: docSourceChannel,
                    isConfidential: docIsConfidential,
                  },
                  () => {
                    setDocumentModalOpen(false);
                    setDocTitle("");
                    setDocFileUrl("");
                    setDocSubmittingParty("");
                  },
                  "Document recorded successfully!"
                );
              }}
              className="space-y-3 text-xs"
            >
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Document Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Technical Evaluation Committee Report & Score Sheets"
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-[#0d253d]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Category</label>
                  <Select
                    value={docCategory}
                    onValueChange={(val) => setDocCategory(val)}
                    triggerClassName="py-2 text-xs rounded-lg font-medium"
                    options={[
                      { value: "TECH_EVAL_REPORT", label: "Technical Evaluation Report" },
                      { value: "FIN_COMPARATIVE_STATEMENT", label: "Comparative Statement" },
                      { value: "NIT", label: "NIT Publication Document" },
                      { value: "CORRIGENDUM", label: "Corrigendum Notice" },
                      { value: "PRE_BID_MINUTES", label: "Pre-Bid Meeting Minutes" },
                      { value: "COMMITTEE_PROCEEDINGS", label: "Committee Proceedings" },
                      { value: "APPROVAL_ORDER", label: "Approval / Sanction Order" },
                      { value: "OTHER", label: "Other Procurement Record" },
                    ]}
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Source Channel</label>
                  <Select
                    value={docSourceChannel}
                    onValueChange={(val) => setDocSourceChannel(val)}
                    triggerClassName="py-2 text-xs rounded-lg"
                    options={[
                      { value: "OFFICIAL_LETTER", label: "Official Dispatch / Letter" },
                      { value: "PHYSICAL_COPY", label: "Physical Submission" },
                      { value: "EMAIL", label: "Email Submission" },
                      { value: "PORTAL", label: "e-Tendering Portal" },
                    ]}
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Submitting Party (Vendor / External Body)</label>
                <input
                  type="text"
                  placeholder="e.g. M/s Voith Hydro or Evaluation Committee"
                  value={docSubmittingParty}
                  onChange={(e) => setDocSubmittingParty(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-[#0d253d]"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Select Document File (PDF, Image, Doc) *</label>
                <div className="flex items-center gap-2">
                  <input
                    type="file"
                    required={!docFileUrl}
                    accept=".pdf,.png,.jpg,.jpeg,.doc,.docx,.xls,.xlsx"
                    disabled={docUploading}
                    onChange={async (e) => {
                      if (e.target.files && e.target.files[0]) {
                        const file = e.target.files[0];
                        setDocUploading(true);
                        try {
                          const fd = new FormData();
                          fd.append("file", file);
                          fd.append("category", docCategory || "TENDER_DOCUMENT");
                          fd.append("title", docTitle || file.name);
                          const res = await fetch("/api/upload", { method: "POST", body: fd });
                          if (res.ok) {
                            const data = await res.json();
                            setDocFileUrl(data.fileUrl);
                            if (!docTitle) setDocTitle(file.name);
                          }
                        } catch (err) {
                          console.error(err);
                        } finally {
                          setDocUploading(false);
                        }
                      }
                    }}
                    className="w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-[#0077b6] hover:file:bg-blue-100 border border-slate-200 rounded-lg p-1.5 cursor-pointer"
                  />
                </div>
                {docUploading && (
                  <p className="text-[11px] text-[#0077b6] flex items-center gap-1 mt-1 font-medium">
                    <Loader2 className="w-3 h-3 animate-spin" /> Uploading document file...
                  </p>
                )}
                {docFileUrl && !docUploading && (
                  <p className="text-[11px] text-emerald-700 flex items-center gap-1 mt-1 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    Attached: <a href={docFileUrl} target="_blank" rel="noreferrer" className="underline font-mono">{docFileUrl}</a>
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 pt-2">
                <input
                  type="checkbox"
                  id="docConfidential"
                  checked={docIsConfidential}
                  onChange={(e) => setDocIsConfidential(e.target.checked)}
                  className="rounded text-[#0d253d]"
                />
                <label htmlFor="docConfidential" className="font-semibold text-amber-800">
                  Internal Confidential (Hidden from external contractors)
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setDocumentModalOpen(false)}
                  className="px-3 py-1.5 text-slate-600 hover:bg-slate-100 rounded font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-[#0077b6] text-white font-semibold rounded hover:bg-[#00669e] disabled:opacity-50"
                >
                  {submitting ? "Attaching..." : "Attach Document"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 7: Link Additional Work */}
      {linkWorkModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLinkWorkModalOpen(false)}
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-150"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl shadow-2xl border border-slate-200/80 max-w-lg w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Briefcase className="w-5 h-5 text-[#0077b6]" />
                <h3 className="text-base font-bold text-[#0d253d]">Link Work Undertaking</h3>
              </div>
              <button
                type="button"
                onClick={() => setLinkWorkModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Select an approved Work from the dropdown to associate with this consolidated procurement tender.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!inputWorkId) {
                  toast.error("Please select a Work to link");
                  return;
                }
                handleGenericSubmit(
                  "works",
                  { workId: inputWorkId, allocationRemarks: inputWorkRemarks },
                  () => {
                    setLinkWorkModalOpen(false);
                    setInputWorkId("");
                    setInputWorkRemarks("");
                  },
                  "Work linked successfully to this tender!"
                );
              }}
              className="space-y-4 text-xs"
            >
              <div>
                <label className="font-semibold text-slate-700 block mb-1.5">
                  Select Work Undertaking <span className="text-rose-500">*</span>
                </label>
                {loadingWorks ? (
                  <div className="py-2.5 px-3 text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-xl flex items-center gap-2">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0077b6]" />
                    Loading registered works...
                  </div>
                ) : availableWorks.length === 0 ? (
                  <div className="py-2.5 px-3 text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-xl">
                    No active Works available to link.
                  </div>
                ) : (
                  <Select
                    value={inputWorkId}
                    onValueChange={(val) => setInputWorkId(val)}
                    placeholder="Search and select Work..."
                    triggerClassName="py-2 text-xs font-semibold rounded-xl bg-white border-slate-300"
                    options={availableWorks.map((w: any) => ({
                      value: w.id,
                      label: `${w.officialReference || w.workReference || w.id} — ${w.title} (${w.owningUnit?.name || w.workType || "Wing"} · ₹${(w.approvedEstimate || 0).toLocaleString("en-IN")})`,
                    }))}
                  />
                )}
                <p className="text-[11px] text-slate-400 mt-1">
                  Type to filter works by reference, title, or owning wing.
                </p>
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1.5">Allocation Scope / Remarks</label>
                <input
                  type="text"
                  placeholder="e.g. Civil cavity works component under Phase 1"
                  value={inputWorkRemarks}
                  onChange={(e) => setInputWorkRemarks(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-[#0077b6] text-xs"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setLinkWorkModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || !inputWorkId}
                  className="px-5 py-2 bg-[#0077b6] text-white text-xs font-semibold rounded-xl hover:bg-[#00669e] disabled:opacity-50 cursor-pointer shadow-xs flex items-center gap-1.5"
                >
                  {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Briefcase className="w-3.5 h-3.5" />}
                  <span>Link Work</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 8: Link Awarded Package */}
      {linkPackageModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLinkPackageModalOpen(false)}
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-150"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl shadow-2xl border border-slate-200/80 max-w-lg w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Layers className="w-5 h-5 text-emerald-700" />
                <h3 className="text-base font-bold text-[#0d253d]">Link Awarded Package</h3>
              </div>
              <button
                type="button"
                onClick={() => setLinkPackageModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Select an awarded contract package (Project) from the dropdown to associate with this originating tender.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!inputProjectId) {
                  toast.error("Please select a Contract Package to link");
                  return;
                }
                handleGenericSubmit(
                  "packages",
                  { projectId: inputProjectId },
                  () => {
                    setLinkPackageModalOpen(false);
                    setInputProjectId("");
                  },
                  "Contract package linked to this tender!"
                );
              }}
              className="space-y-4 text-xs"
            >
              <div>
                <label className="font-semibold text-slate-700 block mb-1.5">
                  Select Project / Package <span className="text-rose-500">*</span>
                </label>
                {loadingProjects ? (
                  <div className="py-2.5 px-3 text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-xl flex items-center gap-2">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-700" />
                    Loading packages...
                  </div>
                ) : availableProjects.length === 0 ? (
                  <div className="py-2.5 px-3 text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-xl">
                    No contract packages available to link.
                  </div>
                ) : (
                  <Select
                    value={inputProjectId}
                    onValueChange={(val) => setInputProjectId(val)}
                    placeholder="Search and select Project/Package..."
                    triggerClassName="py-2 text-xs font-semibold rounded-xl bg-white border-slate-300"
                    options={availableProjects.map((p: any) => ({
                      value: p.id,
                      label: `${p.code} — ${p.title} (${p.contractorName} · ₹${(p.contractValue || 0).toLocaleString("en-IN")})`,
                    }))}
                  />
                )}
                <p className="text-[11px] text-slate-400 mt-1">
                  Type to filter packages by code, title, or contractor name.
                </p>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setLinkPackageModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || !inputProjectId}
                  className="px-5 py-2 bg-emerald-700 text-white text-xs font-semibold rounded-xl hover:bg-emerald-800 disabled:opacity-50 cursor-pointer shadow-xs flex items-center gap-1.5"
                >
                  {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Layers className="w-3.5 h-3.5" />}
                  <span>Link Package</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

