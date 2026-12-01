"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useTenders, useCreateTender, TenderDTO } from "@/hooks/use-tenders";
import { useSession } from "@/lib/auth-client";
import {
  FileText,
  Plus,
  Search,
  Filter,
  Loader2,
  Calendar,
  Layers,
  Award,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Building2,
  ArrowRight,
  Clock,
  Briefcase,
  IndianRupee,
  LayoutGrid,
  List as ListIcon,
  FolderKanban,
} from "lucide-react";
import { format } from "date-fns";
import { Select } from "@/components/ui/select";

export default function TendersRegisterPage() {
  const { data: session } = useSession();
  const [userRole, setUserRole] = useState("NODAL_OFFICER");

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedStage, setSelectedStage] = useState("ALL");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  // Form state
  const [tenderRef, setTenderRef] = useState("");
  const [nitNumber, setNitNumber] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("WORKS");
  const [method, setMethod] = useState("OPEN_E_TENDER_TWO_COVER");
  const [estimatedValue, setEstimatedValue] = useState("");
  const [pubDate, setPubDate] = useState("");
  const [subStartDate, setSubStartDate] = useState("");
  const [subEndDate, setSubEndDate] = useState("");
  const [openingDate, setOpeningDate] = useState("");
  const [preBidDate, setPreBidDate] = useState("");
  const [preBidVenue, setPreBidVenue] = useState("");
  const [remarks, setRemarks] = useState("");

  useEffect(() => {
    if (session?.user) {
      setUserRole((session.user as any).role || "NODAL_OFFICER");
    }
  }, [session]);

  const { data: tenders = [], isLoading, refetch } = useTenders({
    search: searchTerm,
    stage: selectedStage,
    category: selectedCategory,
  });

  const createMutation = useCreateTender();

  const canCreateTender = userRole === "ADMIN" || userRole === "NODAL_OFFICER";
  const isContractor = userRole === "CONTRACTOR";

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenderRef.trim() || !title.trim()) {
      alert("Tender Reference and Title are required.");
      return;
    }

    try {
      await createMutation.mutateAsync({
        tenderReference: tenderRef.trim(),
        nitNumber: nitNumber.trim() || tenderRef.trim(),
        title: title.trim(),
        description: description.trim() || null,
        procurementCategory: category,
        procurementMethod: method,
        estimatedValue: estimatedValue || null,
        publicationDate: pubDate || null,
        bidSubmissionStartDate: subStartDate || null,
        bidSubmissionEndDate: subEndDate || null,
        bidOpeningDate: openingDate || null,
        preBidMeetingDate: preBidDate || null,
        preBidMeetingVenue: preBidVenue.trim() || null,
        remarks: remarks.trim() || null,
        stage: "NIT_PUBLISHED",
        status: "PUBLISHED",
      });

      setShowCreateModal(false);
      // Reset form
      setTenderRef("");
      setNitNumber("");
      setTitle("");
      setDescription("");
      setEstimatedValue("");
      setPubDate("");
      setSubStartDate("");
      setSubEndDate("");
      setOpeningDate("");
      setPreBidDate("");
      setPreBidVenue("");
      setRemarks("");
      refetch();
    } catch (err: any) {
      alert(err.message || "Failed to create tender");
    }
  };

  const getStageBadge = (stage?: string | null) => {
    switch (stage) {
      case "AWARDED":
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-300"><Award className="w-3 h-3" /> Awarded</span>;
      case "RECOMMENDED_FOR_AWARD":
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-100 text-purple-800 border border-purple-300"><CheckCircle2 className="w-3 h-3" /> Recommended</span>;
      case "FINANCIAL_EVALUATION":
      case "FINANCIAL_BID_OPENED":
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-100 text-indigo-800 border border-indigo-300">Financial Bid Open</span>;
      case "TECHNICAL_EVALUATION":
      case "TECHNICAL_BID_OPENED":
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800 border border-blue-300">Technical Eval</span>;
      case "PRE_BID":
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-300"><Clock className="w-3 h-3" /> Pre-Bid Active</span>;
      case "NIT_PUBLISHED":
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-cyan-100 text-cyan-800 border border-cyan-300">NIT Published</span>;
      case "CANCELLED":
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-100 text-rose-800 border border-rose-300">Cancelled</span>;
      default:
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-300">Draft</span>;
    }
  };

  // KPI calculations
  const totalTendersCount = tenders.length;
  const activeTendersCount = tenders.filter((t) => t.stage !== "AWARDED" && t.stage !== "CANCELLED").length;
  const totalEstimatedCost = tenders.reduce((sum, t) => sum + (t.estimatedValue || 0), 0);
  const evaluationCount = tenders.filter((t) => t.stage?.includes("EVALUATION") || t.stage?.includes("BID_OPENED") || t.stage === "PRE_BID").length;
  const awardedCount = tenders.filter((t) => t.stage === "AWARDED" || t.stage === "RECOMMENDED_FOR_AWARD").length;

  return (
    <div className="space-y-6 font-sans pb-28">
      {/* Header Banner matching Image 1 */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#0077b6] text-white flex items-center justify-center shadow-md shadow-blue-500/20 shrink-0">
            <FileText className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Procurement & Tenders</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Structured tracking of e-NITs, corrigenda, clarifications, bidder scrutiny, comparative statements and contract awards
            </p>
          </div>
        </div>

        {canCreateTender && (
          <Link
            href="/tenders/new"
            className="bg-[#0077b6] hover:bg-[#00669e] text-white text-xs font-semibold px-4 py-2.5 rounded-xl transition-all shadow-sm shadow-blue-500/20 flex items-center gap-2 cursor-pointer active:translate-y-px shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Initiate New Procurement / e-NIT</span>
          </Link>
        )}
      </div>

      {/* 4 Stat KPI Cards matching Image 1 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total Tenders */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-slate-600">Total Procurement NITs</span>
            <div className="w-8 h-8 rounded-xl bg-sky-50 text-[#0077b6] flex items-center justify-center">
              <FolderKanban className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-bold text-slate-900 tracking-tight">{totalTendersCount}</div>
          <div className="text-[11px] text-slate-500 mt-3 flex items-center justify-between">
            <span>Active: <strong className="text-slate-800">{activeTendersCount}</strong></span>
            <span>Awarded: <strong className="text-emerald-700">{awardedCount}</strong></span>
          </div>
        </div>

        {/* Card 2: Estimated Value */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-slate-600">Total Estimated Value</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <IndianRupee className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-bold text-slate-900 tracking-tight">
            ₹{(totalEstimatedCost / 10000000).toFixed(2)} <span className="text-base font-normal text-slate-500">Cr</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-3 flex items-center justify-between">
            <span>Raw: ₹{totalEstimatedCost.toLocaleString("en-IN")}</span>
          </div>
        </div>

        {/* Card 3: In Evaluation */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-slate-600">Active Bids & Scrutiny</span>
            <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
              <Layers className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-bold text-slate-900 tracking-tight">{evaluationCount}</div>
          <div className="text-[11px] text-slate-500 mt-3 flex items-center justify-between">
            <span>Under Evaluation / Pre-Bid</span>
          </div>
        </div>

        {/* Card 4: Awarded Packages */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-slate-600">Awarded Contracts</span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Award className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-bold text-slate-900 tracking-tight">{awardedCount}</div>
          <div className="text-[11px] text-slate-500 mt-3 flex items-center justify-between">
            <span>Award Rate: <strong className="text-slate-800">{totalTendersCount > 0 ? Math.round((awardedCount / totalTendersCount) * 100) : 0}%</strong></span>
          </div>
        </div>
      </div>

      {/* Filter and View Toolbar matching Image 1 */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            {/* Stage Filter */}
            <div className="w-52">
              <Select
                value={selectedStage}
                onValueChange={(val) => setSelectedStage(val)}
                triggerClassName="py-2 text-xs font-semibold rounded-xl"
                options={[
                  { value: "ALL", label: "All Procurement Stages" },
                  { value: "NIT_PUBLISHED", label: "NIT Published" },
                  { value: "PRE_BID", label: "Pre-Bid Stage" },
                  { value: "TECHNICAL_BID_OPENED", label: "Technical Bid Opened" },
                  { value: "TECHNICAL_EVALUATION", label: "Technical Evaluation" },
                  { value: "FINANCIAL_BID_OPENED", label: "Financial Bid Opened" },
                  { value: "FINANCIAL_EVALUATION", label: "Financial Evaluation" },
                  { value: "RECOMMENDED_FOR_AWARD", label: "Recommended for Award" },
                  { value: "AWARDED", label: "Contract Awarded" },
                  { value: "CANCELLED", label: "Cancelled" },
                ]}
              />
            </div>

            {/* Category Filter */}
            <div className="w-48">
              <Select
                value={selectedCategory}
                onValueChange={(val) => setSelectedCategory(val)}
                triggerClassName="py-2 text-xs font-semibold rounded-xl"
                options={[
                  { value: "ALL", label: "All Categories" },
                  { value: "WORKS", label: "Works (Civil/Hydro/E&M)" },
                  { value: "GOODS", label: "Goods & Equipment" },
                  { value: "SERVICES", label: "Services / AMC" },
                  { value: "CONSULTANCY", label: "Consultancy" },
                ]}
              />
            </div>

            {/* Search Input */}
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
              <input
                type="text"
                placeholder="Search by e-NIT reference, tender title, or keywords..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-[#f4f7fa] border border-slate-200/80 rounded-xl pl-9 pr-3.5 py-2 text-xs text-slate-800 focus:outline-none focus:border-[#0077b6]"
              />
            </div>
          </div>

          {/* Grid / List Switcher */}
          <div className="flex items-center gap-1.5 self-end md:self-auto shrink-0 border border-slate-200/80 rounded-xl p-1 bg-[#f4f7fa]">
            <button
              onClick={() => setViewMode("grid")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                viewMode === "grid"
                  ? "bg-white text-[#0077b6] shadow-xs"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" /> Grid
            </button>
            <button
              onClick={() => setViewMode("list")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                viewMode === "list"
                  ? "bg-white text-[#0077b6] shadow-xs"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              <ListIcon className="w-3.5 h-3.5" /> List
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      {isLoading ? (
        <div className="p-12 text-center text-slate-400 flex flex-col items-center justify-center gap-2">
          <Loader2 className="w-8 h-8 animate-spin text-[#0077b6]" />
          <span className="text-xs">Loading procurement register...</span>
        </div>
      ) : tenders.length === 0 ? (
        <div className="bg-white border border-slate-200/80 rounded-2xl p-12 text-center text-slate-400 shadow-xs">
          <FileText className="w-10 h-10 mx-auto text-slate-300 mb-2" />
          <h3 className="text-sm font-semibold text-slate-700">No Procurement Tenders Found</h3>
          <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
            {isContractor
              ? "No procurement records associated with your awarded packages."
              : "No tenders match your active search filters. Initiate an e-NIT to track procurement lifecycle."}
          </p>
        </div>
      ) : viewMode === "grid" ? (
        /* 3-Column Card Grid matching Image 1 */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {tenders.map((tender) => {
            const isAwarded = tender.stage === "AWARDED" || tender.stage === "RECOMMENDED_FOR_AWARD";
            const isEvaluation = tender.stage?.includes("EVALUATION") || tender.stage?.includes("BID_OPENED");
            const isCancelled = tender.stage === "CANCELLED";

            const topBorderColor = isAwarded
              ? "border-t-4 border-t-emerald-500"
              : isEvaluation
              ? "border-t-4 border-t-sky-500"
              : isCancelled
              ? "border-t-4 border-t-rose-400"
              : "border-t-4 border-t-amber-400";

            return (
              <div
                key={tender.id}
                className={`bg-white rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md transition-all flex flex-col justify-between overflow-hidden ${topBorderColor}`}
              >
                <div className="p-5 space-y-4">
                  {/* Top row */}
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={`/tenders/${tender.id}`}
                      className="font-bold text-slate-900 text-sm hover:text-[#0077b6] transition-colors line-clamp-2"
                    >
                      {tender.title}
                    </Link>
                    <span className="shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                      {tender.procurementCategory}
                    </span>
                  </div>

                  {/* NIT Ref */}
                  <div className="text-xs text-slate-500 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] font-semibold text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded">
                        {tender.nitNumber || tender.tenderReference}
                      </span>
                      {tender.publicationDate && (
                        <span className="text-[11px] text-slate-400">
                          Pub: {format(new Date(tender.publicationDate), "dd MMM yyyy")}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Estimated Value */}
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="text-slate-500 font-medium">Estimated Value</span>
                    <span className="font-bold text-slate-900 font-tabular">
                      {tender.estimatedValue ? `₹${tender.estimatedValue.toLocaleString("en-IN")}` : "Unestimated"}
                    </span>
                  </div>

                  {/* Stage Badge & Method */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {getStageBadge(tender.stage)}
                    <span className="text-[10px] font-semibold bg-slate-50 text-slate-600 border border-slate-200 px-2 py-0.5 rounded-lg">
                      {tender.procurementMethod?.replace(/_/g, " ")}
                    </span>
                  </div>
                </div>

                {/* Footer */}
                <div className="p-4 bg-[#f8fafc] border-t border-slate-100 flex items-center justify-between text-xs">
                  <div className="text-slate-500 text-[11px]">
                    {tender.bidSubmissionEndDate ? (
                      <span>Due: <strong>{format(new Date(tender.bidSubmissionEndDate), "dd MMM yyyy")}</strong></span>
                    ) : (
                      <span>Open e-Tender</span>
                    )}
                  </div>
                  <Link
                    href={`/tenders/${tender.id}`}
                    className="font-semibold text-[#0077b6] hover:text-[#00669e] flex items-center gap-1"
                  >
                    <span>View Tender</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* List Table View */
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#f8fafc] border-b border-slate-200/80 text-slate-500 font-semibold uppercase text-[10px] tracking-wider">
                  <th className="py-3 px-4">e-NIT Reference</th>
                  <th className="py-3 px-4">Tender Title & Scope</th>
                  <th className="py-3 px-4">Category & Method</th>
                  <th className="py-3 px-4">Estimated Value</th>
                  <th className="py-3 px-4">Current Stage</th>
                  <th className="py-3 px-4">Associated Works</th>
                  <th className="py-3 px-4">Awarded Packages</th>
                  <th className="py-3 px-4 text-right">Workspace</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tenders.map((tender) => (
                  <tr key={tender.id} className="hover:bg-slate-50/70 transition">
                    <td className="py-3 px-4">
                      <div className="font-bold text-[#0d253d] font-mono">
                        {tender.nitNumber || tender.tenderReference}
                      </div>
                      {tender.nitDate && (
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          Dated: {format(new Date(tender.nitDate), "dd MMM yyyy")}
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-4 max-w-xs">
                      <div className="font-semibold text-slate-800 line-clamp-1">{tender.title}</div>
                      {tender.description && (
                        <div className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                          {tender.description}
                        </div>
                      )}
                      {tender.winningBidderName && (
                        <div className="text-[10px] text-emerald-700 font-medium flex items-center gap-1 mt-1">
                          <Award className="w-3 h-3 text-emerald-600" />
                          Awardee: {tender.winningBidderName}
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-4">
                      <span className="inline-block px-2 py-0.5 text-[10px] font-semibold bg-slate-100 text-slate-700 rounded border border-slate-200">
                        {tender.procurementCategory || "WORKS"}
                      </span>
                      <div className="text-[10px] text-slate-400 mt-0.5">
                        {tender.procurementMethod === "OPEN_E_TENDER_TWO_COVER"
                          ? "Two-Cover Open e-Tender"
                          : tender.procurementMethod || "Open Tender"}
                      </div>
                    </td>

                    <td className="py-3 px-4 font-mono font-medium text-slate-800">
                      {tender.estimatedValue ? (
                        <>₹{tender.estimatedValue.toLocaleString("en-IN")}</>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                      {tender.awardedValue && (
                        <div className="text-[10px] text-emerald-700 font-bold mt-0.5">
                          Award: ₹{tender.awardedValue.toLocaleString("en-IN")}
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-4">
                      {getStageBadge(tender.stage || tender.status)}
                    </td>

                    <td className="py-3 px-4">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium bg-blue-50 text-blue-700 rounded border border-blue-200">
                        <Briefcase className="w-3 h-3" />
                        {tender._count?.workLinks || 0} Work{(tender._count?.workLinks || 0) === 1 ? "" : "s"}
                      </span>
                    </td>

                    <td className="py-3 px-4">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium bg-emerald-50 text-emerald-700 rounded border border-emerald-200">
                        <Layers className="w-3 h-3" />
                        {tender._count?.projects || 0} Package{(tender._count?.projects || 0) === 1 ? "" : "s"}
                      </span>
                    </td>

                    <td className="py-3 px-4 text-right">
                      <Link
                        href={`/tenders/${tender.id}`}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-100 text-[#0d253d] hover:bg-[#0d253d] hover:text-white rounded text-xs font-semibold transition"
                      >
                        Manage <ArrowRight className="w-3 h-3" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* New Procurement Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl border border-slate-200 max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 mb-4">
              <div>
                <h3 className="text-base font-bold text-[#0d253d]">Initiate New Procurement Record</h3>
                <p className="text-xs text-slate-500">Record a new e-NIT tender for institutional procurement tracking.</p>
              </div>
              <button
                onClick={() => setShowCreateModal(false)}
                className="text-slate-400 hover:text-slate-600 text-lg font-bold"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    e-NIT / Tender Reference <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. e-NIT No. 12 of 2026-27"
                    value={tenderRef}
                    onChange={(e) => setTenderRef(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-[#0d253d]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">NIT Number</label>
                  <input
                    type="text"
                    placeholder="e.g. JKSPDC/CE/BGL/NIT-12"
                    value={nitNumber}
                    onChange={(e) => setNitNumber(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-[#0d253d]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tender Title <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Turnkey Refurbishment of Turbines & Penstock at Baglihar Stage-II"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full text-xs px-3 py-2 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-[#0d253d]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Description / Scope Summary</label>
                <textarea
                  rows={2}
                  placeholder="Summary of procurement scope, specifications and package deliverables..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full text-xs px-3 py-2 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-[#0d253d]"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                  <Select
                    value={category}
                    onValueChange={(val) => setCategory(val)}
                    triggerClassName="py-2 text-xs rounded-lg"
                    options={[
                      { value: "WORKS", label: "Works (Civil/Hydro/E&M)" },
                      { value: "GOODS", label: "Goods & Equipment" },
                      { value: "SERVICES", label: "Services / O&M" },
                      { value: "CONSULTANCY", label: "Consultancy" },
                    ]}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Method</label>
                  <Select
                    value={method}
                    onValueChange={(val) => setMethod(val)}
                    triggerClassName="py-2 text-xs rounded-lg"
                    options={[
                      { value: "OPEN_E_TENDER_TWO_COVER", label: "Open e-Tender (Two-Cover)" },
                      { value: "OPEN_E_TENDER_SINGLE_COVER", label: "Open e-Tender (Single Cover)" },
                      { value: "LIMITED_TENDER", label: "Limited Tender" },
                      { value: "DIRECT_CONTRACTING", label: "Direct / Nomination" },
                    ]}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Estimated Tender Value (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="e.g. 50000000"
                    value={estimatedValue}
                    onChange={(e) => setEstimatedValue(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-[#0d253d]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Publication Date</label>
                  <input
                    type="date"
                    value={pubDate}
                    onChange={(e) => setPubDate(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-[#0d253d]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Bid Opening Date</label>
                  <input
                    type="date"
                    value={openingDate}
                    onChange={(e) => setOpeningDate(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-[#0d253d]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Bid Submission Start</label>
                  <input
                    type="date"
                    value={subStartDate}
                    onChange={(e) => setSubStartDate(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-[#0d253d]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Bid Submission End</label>
                  <input
                    type="date"
                    value={subEndDate}
                    onChange={(e) => setSubEndDate(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-[#0d253d]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Pre-Bid Meeting Date</label>
                  <input
                    type="date"
                    value={preBidDate}
                    onChange={(e) => setPreBidDate(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-[#0d253d]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Pre-Bid Venue</label>
                  <input
                    type="text"
                    placeholder="e.g. Conference Room, Corporate Office, Jammu"
                    value={preBidVenue}
                    onChange={(e) => setPreBidVenue(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-[#0d253d]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Remarks</label>
                <input
                  type="text"
                  placeholder="Allocation remarks or procurement authority reference..."
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  className="w-full text-xs px-3 py-2 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-[#0d253d]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-md font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0d253d] text-white text-xs font-semibold rounded-md hover:bg-[#1a365d] transition shadow-sm disabled:opacity-50"
                >
                  {createMutation.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Create Procurement Record
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

