"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useSession } from "@/lib/auth-client";
import { toast } from "@/components/ui/toast";
import { Select, SearchableMultiSelect } from "@/components/ui/select";
import {
  ArrowLeft,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  IndianRupee,
  Layers,
  Loader2,
  Plus,
  ShieldAlert,
  Sparkles,
  X,
} from "lucide-react";

function CreateTenderContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: session } = useSession();

  const originWorkId = searchParams.get("workId") || "";
  const originWorkTitle = searchParams.get("workTitle") || "";

  const [userRole, setUserRole] = useState("NODAL_OFFICER");
  const [submitting, setSubmitting] = useState(false);

  // Available Works for multi-select
  const [availableWorks, setAvailableWorks] = useState<any[]>([]);
  const [loadingWorks, setLoadingWorks] = useState(false);

  // Form fields
  const [tenderReference, setTenderReference] = useState("");
  const [nitNumber, setNitNumber] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [procurementCategory, setProcurementCategory] = useState("WORKS");
  const [procurementMethod, setProcurementMethod] = useState("OPEN_E_TENDER_TWO_COVER");
  const [estimatedValue, setEstimatedValue] = useState("");
  const [currency, setCurrency] = useState("INR");

  // Multi-work linking
  const [selectedWorkIds, setSelectedWorkIds] = useState<string[]>(() =>
    originWorkId ? [originWorkId] : []
  );
  const [allocationRemarks, setAllocationRemarks] = useState(
    originWorkTitle ? `Primary procurement tender for ${originWorkTitle}` : ""
  );

  // Critical timelines
  const [publicationDate, setPublicationDate] = useState("");
  const [bidSubmissionStartDate, setBidSubmissionStartDate] = useState("");
  const [bidSubmissionEndDate, setBidSubmissionEndDate] = useState("");
  const [bidOpeningDate, setBidOpeningDate] = useState("");
  const [preBidMeetingDate, setPreBidMeetingDate] = useState("");
  const [preBidMeetingVenue, setPreBidMeetingVenue] = useState("");
  const [remarks, setRemarks] = useState("");

  useEffect(() => {
    if (session?.user) {
      setUserRole((session.user as any).role || "NODAL_OFFICER");
    }
  }, [session]);

  // Load available works for multi-select
  useEffect(() => {
    async function loadWorks() {
      setLoadingWorks(true);
      try {
        const res = await fetch("/api/works");
        if (res.ok) {
          const data = await res.json();
          const items = Array.isArray(data) ? data : data.works || [];
          setAvailableWorks(items);
        }
      } catch (err) {
        console.error("Failed to fetch works for tender creation", err);
      } finally {
        setLoadingWorks(false);
      }
    }
    loadWorks();
  }, []);

  // Sync originWorkId if it loads later
  useEffect(() => {
    if (originWorkId && !selectedWorkIds.includes(originWorkId)) {
      setSelectedWorkIds((prev) => [...prev, originWorkId]);
    }
  }, [originWorkId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenderReference.trim() || !title.trim()) {
      toast.warning("Tender Reference and Title are mandatory fields.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        tenderReference: tenderReference.trim(),
        nitNumber: (nitNumber.trim() || tenderReference.trim()),
        title: title.trim(),
        description: description.trim() || null,
        procurementCategory,
        procurementMethod,
        currency,
        estimatedValue: estimatedValue ? parseFloat(estimatedValue) : null,
        publicationDate: publicationDate || null,
        bidSubmissionStartDate: bidSubmissionStartDate || null,
        bidSubmissionEndDate: bidSubmissionEndDate || null,
        bidOpeningDate: bidOpeningDate || null,
        preBidMeetingDate: preBidMeetingDate || null,
        preBidMeetingVenue: preBidMeetingVenue.trim() || null,
        remarks: remarks.trim() || null,
        stage: "NIT_PUBLISHED",
        status: "PUBLISHED",
        workIds: selectedWorkIds,
        allocationRemarks: allocationRemarks.trim() || null,
      };

      const res = await fetch("/api/tenders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to create procurement tender");
      }

      toast.success(
        `e-NIT ${data.tenderReference || tenderReference} created and registered successfully`
      );

      // Route to the newly created tender, passing origin context so user can return smoothly
      const redirectUrl = originWorkId
        ? `/tenders/${data.id}?fromWork=${originWorkId}`
        : `/tenders/${data.id}`;

      router.push(redirectUrl);
    } catch (err: any) {
      toast.error(err.message || "Failed to register tender");
    } finally {
      setSubmitting(false);
    }
  };

  const isContractor = userRole === "CONTRACTOR";
  if (isContractor) {
    return (
      <div className="max-w-2xl mx-auto mt-16 p-8 bg-rose-50 border border-rose-200 rounded-2xl text-center space-y-4">
        <ShieldAlert className="w-10 h-10 text-rose-600 mx-auto" />
        <h2 className="text-lg font-bold text-rose-900">Access Restricted</h2>
        <p className="text-xs text-rose-700">
          Contractor accounts are not authorized to publish new e-NITs or initiate procurement.
        </p>
        <Link
          href="/tenders"
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-rose-600 text-white text-xs font-semibold rounded-xl hover:bg-rose-700 transition"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Procurement Register
        </Link>
      </div>
    );
  }

  const originWorkObj = availableWorks.find((w) => w.id === originWorkId);

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-24">
      {/* Top Header & Breadcrumb */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            {originWorkId ? (
              <Link
                href={`/works/${originWorkId}?tab=tenders`}
                className="hover:text-[#0077b6] font-medium flex items-center gap-1"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Return to Work
              </Link>
            ) : (
              <Link
                href="/tenders"
                className="hover:text-[#0077b6] font-medium flex items-center gap-1"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Procurement Register
              </Link>
            )}
            <span>/</span>
            <span className="font-semibold text-slate-700">Initiate New Procurement</span>
          </div>
          <h1 className="text-2xl font-bold text-[#0d253d] tracking-tight flex items-center gap-2.5">
            <FileText className="w-6 h-6 text-[#0077b6]" />
            Initiate Procurement Tender / e-NIT
          </h1>
          <p className="text-xs text-slate-500">
            Register and publish an official e-NIT notice, configure multi-work allocations, and define procurement deadlines.
          </p>
        </div>

        {originWorkId && (
          <Link
            href={`/works/${originWorkId}?tab=tenders`}
            className="self-start sm:self-auto px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Originating Work
          </Link>
        )}
      </div>

      {/* Origin Work Context Banner */}
      {originWorkId && (
        <div className="bg-sky-50 border border-sky-200/80 rounded-2xl p-4 flex items-start justify-between gap-3 shadow-xs">
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-xl bg-[#0077b6] text-white flex items-center justify-center shrink-0 mt-0.5">
              <Briefcase className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider bg-sky-200 text-sky-900 px-2 py-0.5 rounded-md">
                  Originating Work
                </span>
                <span className="text-xs font-mono font-bold text-[#0d253d]">
                  {originWorkObj?.workReference || "Work Undertaking"}
                </span>
              </div>
              <p className="text-xs font-semibold text-slate-800 mt-1">
                {originWorkTitle || originWorkObj?.title || originWorkId}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                This procurement tender is being initiated directly for this Work and will be linked automatically upon registration.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Form Card */}
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Section 1: Tender Identity & Notification */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 space-y-4">
          <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#0d253d] flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#0077b6]" />
              1. Tender Identity & Classification
            </h2>
            <span className="text-[11px] text-slate-400 font-medium">Fields with * are mandatory</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                e-NIT Reference Number <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={tenderReference}
                onChange={(e) => setTenderReference(e.target.value)}
                placeholder="e.g. e-NIT No. 04 of 2026-27"
                className="w-full bg-[#f8fafc] border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs font-mono font-semibold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-[#0077b6]/20 focus:border-[#0077b6]"
              />
              <span className="text-[10px] text-slate-400 mt-1 block">
                Official tender reference number as published in the gazette/tender notice.
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                e-Tender Portal Reference / Internal NIT No.
              </label>
              <input
                type="text"
                value={nitNumber}
                onChange={(e) => setNitNumber(e.target.value)}
                placeholder="e.g. JKSPDC/CHEP/NIT-4/2026"
                className="w-full bg-[#f8fafc] border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs font-mono text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-[#0077b6]/20 focus:border-[#0077b6]"
              />
              <span className="text-[10px] text-slate-400 mt-1 block">
                Optional e-portal identifier if different from the official e-NIT number.
              </span>
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Tender Title / Subject of Work <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Supply, Installation, Testing & Commissioning of Turbine Spares & Valve Assemblies"
                className="w-full bg-[#f8fafc] border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-[#0077b6]/20 focus:border-[#0077b6]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Procurement Category
              </label>
              <Select
                value={procurementCategory}
                onValueChange={(val) => setProcurementCategory(val)}
                triggerClassName="py-2.5 text-xs font-semibold rounded-xl bg-[#f8fafc] border-slate-300"
                options={[
                  { value: "WORKS", label: "Works (Civil, Electro-Mechanical & Hydro)" },
                  { value: "GOODS", label: "Goods (Equipment, Consumables & Spares)" },
                  { value: "SERVICES", label: "Services (O&M, Security, Logistics)" },
                  { value: "CONSULTANCY", label: "Consultancy (Engineering, DPR & Feasibility)" },
                ]}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Procurement Method
              </label>
              <Select
                value={procurementMethod}
                onValueChange={(val) => setProcurementMethod(val)}
                triggerClassName="py-2.5 text-xs font-semibold rounded-xl bg-[#f8fafc] border-slate-300"
                options={[
                  { value: "OPEN_E_TENDER_TWO_COVER", label: "Open e-Tender (Two-Cover System)" },
                  { value: "OPEN_E_TENDER_SINGLE_COVER", label: "Open e-Tender (Single-Cover System)" },
                  { value: "LIMITED_TENDER", label: "Limited Tender Enquiry (LTE)" },
                  { value: "SINGLE_SOURCE", label: "Single Source / Proprietary" },
                  { value: "GeM_PORTAL", label: "Government e-Marketplace (GeM)" },
                ]}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Estimated Tender Value (₹)
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2.5 text-xs font-bold text-slate-400">₹</span>
                <input
                  type="number"
                  value={estimatedValue}
                  onChange={(e) => setEstimatedValue(e.target.value)}
                  placeholder="e.g. 25000000"
                  className="w-full bg-[#f8fafc] border border-slate-300 rounded-xl pl-7 pr-3.5 py-2.5 text-xs font-mono font-bold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-[#0077b6]/20 focus:border-[#0077b6]"
                />
              </div>
              <span className="text-[10px] text-slate-400 mt-1 block">
                Sanctioned or estimated tender value in Indian Rupees.
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Billing Currency
              </label>
              <input
                type="text"
                disabled
                value="INR (Indian Rupee - ₹)"
                className="w-full bg-slate-100 border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs text-slate-600 font-semibold"
              />
            </div>
          </div>
        </div>

        {/* Section 2: Associated Works (Multi-Select) */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-[#0d253d] flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-[#0077b6]" />
              2. Associated Works & Scope Allocation (Consolidated Procurement)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Select one or multiple Works covered under this procurement exercise. One tender can span multiple Works without duplication.
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Select Works Covered Under This Tender
              </label>
              {loadingWorks ? (
                <div className="py-3 text-xs text-slate-500 flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0077b6]" /> Loading Works register...
                </div>
              ) : (
                <SearchableMultiSelect
                  values={selectedWorkIds}
                  onValuesChange={(vals) => setSelectedWorkIds(vals)}
                  placeholder="Search and select one or more Works..."
                  searchPlaceholder="Search by Work title, reference, or category..."
                  triggerClassName="py-2.5 text-xs font-semibold rounded-xl bg-[#f8fafc] border-slate-300"
                  options={availableWorks.map((w) => ({
                    value: w.id,
                    label: `${w.workReference} — ${w.title}`,
                    subLabel: `${w.owningUnit?.name || w.category || "Capital Works"} • Est: ₹${(w.approvedEstimate || 0).toLocaleString("en-IN")}`,
                    badge: w.status,
                    searchKeywords: `${w.workReference} ${w.title} ${w.owningUnit?.name || ""}`,
                  }))}
                />
              )}
              <span className="text-[10px] text-slate-400 mt-1 block">
                {selectedWorkIds.length} Work undertaking(s) currently selected for this procurement.
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Scope Allocation Remarks
              </label>
              <textarea
                rows={2}
                value={allocationRemarks}
                onChange={(e) => setAllocationRemarks(e.target.value)}
                placeholder="e.g. Turnkey package covering civil structures for Work A and mechanical overhaul for Work B"
                className="w-full bg-[#f8fafc] border border-slate-300 rounded-xl p-3 text-xs text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-[#0077b6]/20 focus:border-[#0077b6]"
              />
            </div>
          </div>
        </div>

        {/* Section 3: Critical Procurement Timelines */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-[#0d253d] flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#0077b6]" />
              3. Critical Procurement Timelines & Key Dates
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Establish public submission windows, pre-bid conferences, and opening schedules.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                e-NIT Publication Date
              </label>
              <input
                type="date"
                value={publicationDate}
                onChange={(e) => setPublicationDate(e.target.value)}
                className="w-full bg-[#f8fafc] border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-[#0077b6]/20"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Bid Submission Start Date
              </label>
              <input
                type="date"
                value={bidSubmissionStartDate}
                onChange={(e) => setBidSubmissionStartDate(e.target.value)}
                className="w-full bg-[#f8fafc] border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-[#0077b6]/20"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Bid Submission End Date (Due Date)
              </label>
              <input
                type="date"
                value={bidSubmissionEndDate}
                onChange={(e) => setBidSubmissionEndDate(e.target.value)}
                className="w-full bg-[#f8fafc] border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-[#0077b6]/20"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Technical Bid Opening Date
              </label>
              <input
                type="date"
                value={bidOpeningDate}
                onChange={(e) => setBidOpeningDate(e.target.value)}
                className="w-full bg-[#f8fafc] border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-[#0077b6]/20"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Pre-Bid Meeting Date
              </label>
              <input
                type="date"
                value={preBidMeetingDate}
                onChange={(e) => setPreBidMeetingDate(e.target.value)}
                className="w-full bg-[#f8fafc] border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-[#0077b6]/20"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Pre-Bid Meeting Venue / Link
              </label>
              <input
                type="text"
                value={preBidMeetingVenue}
                onChange={(e) => setPreBidMeetingVenue(e.target.value)}
                placeholder="e.g. Conference Hall, JKSPDC Corporate Office"
                className="w-full bg-[#f8fafc] border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-[#0077b6]/20"
              />
            </div>
          </div>
        </div>

        {/* Section 4: Scope & Remarks */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-[#0d253d] flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#0077b6]" />
              4. Detailed Scope & Procurement Remarks
            </h2>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Tender Scope & Technical Description
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Provide a comprehensive technical description of the scope, deliverables, supply schedule, or engineering constraints..."
                className="w-full bg-[#f8fafc] border border-slate-300 rounded-xl p-3 text-xs text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-[#0077b6]/20 focus:border-[#0077b6]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Administrative Notes / Special Conditions
              </label>
              <textarea
                rows={2}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="e.g. Subject to J&K PWD manual tender conditions; contractor must hold Class A registration."
                className="w-full bg-[#f8fafc] border border-slate-300 rounded-xl p-3 text-xs text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-[#0077b6]/20 focus:border-[#0077b6]"
              />
            </div>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2">
          {originWorkId ? (
            <Link
              href={`/works/${originWorkId}?tab=tenders`}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800 flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Return to Originating Work without Saving
            </Link>
          ) : (
            <Link
              href="/tenders"
              className="text-xs font-semibold text-slate-500 hover:text-slate-800 flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Return to Procurement Register
            </Link>
          )}

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                if (originWorkId) {
                  router.push(`/works/${originWorkId}?tab=tenders`);
                } else {
                  router.push("/tenders");
                }
              }}
              className="px-5 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-2.5 rounded-xl bg-[#0077b6] hover:bg-[#005f92] text-white text-xs font-semibold flex items-center gap-2 shadow-sm transition-all cursor-pointer disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Registering e-NIT...</span>
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4" />
                  <span>Register & Publish e-NIT</span>
                </>
              )}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

export default function CreateTenderPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center min-h-[300px]">
          <Loader2 className="w-6 h-6 animate-spin text-[#0077b6]" />
        </div>
      }
    >
      <CreateTenderContent />
    </Suspense>
  );
}

