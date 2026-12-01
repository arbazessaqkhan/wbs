"use client";

import { useState } from "react";
import { format } from "date-fns";
import { Select } from "@/components/ui/select";
import {
  FileText,
  Building2,
  Calendar,
  IndianRupee,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Layers,
  Plus,
  Edit3,
  ExternalLink,
  AlertTriangle,
  History,
  Trash2,
  Check,
  X,
  FileCheck2,
  FileSpreadsheet,
  Package,
  Wrench,
  HelpCircle,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Upload,
  Download,
  Paperclip,
  Eye,
  Loader2,
} from "lucide-react";

interface ContractScopeWorkspaceProps {
  project: any;
  userRole: string;
  onRefresh: () => void;
}

export function ContractScopeWorkspace({
  project,
  userRole,
  onRefresh,
}: ContractScopeWorkspaceProps) {
  const [subTab, setSubTab] = useState<
    "terms" | "scope" | "payment_schedule" | "securities" | "documents"
  >("terms");

  // Modal states
  const [editTermsModalOpen, setEditTermsModalOpen] = useState(false);
  const [addScopeModalOpen, setAddScopeModalOpen] = useState(false);
  const [reviseScopeModalOpen, setReviseScopeModalOpen] = useState(false);
  const [selectedScopeItem, setSelectedScopeItem] = useState<any>(null);
  const [addPaymentTermModalOpen, setAddPaymentTermModalOpen] = useState(false);
  const [addBgModalOpen, setAddBgModalOpen] = useState(false);
  const [revisionHistoryItem, setRevisionHistoryItem] = useState<any>(null);

  // Form states for Terms
  const [agreementNumber, setAgreementNumber] = useState(project.agreementNumber || "");
  const [agreementDate, setAgreementDate] = useState(
    project.agreementDate ? format(new Date(project.agreementDate), "yyyy-MM-dd") : ""
  );
  const [contractCategory, setContractCategory] = useState(project.contractCategory || "CIVIL");
  const [contractDescription, setContractDescription] = useState(project.contractDescription || "");
  const [engineerInChargeName, setEngineerInChargeName] = useState(project.engineerInChargeName || "");
  const [engineerInChargeDesignation, setEngineerInChargeDesignation] = useState(
    project.engineerInChargeDesignation || ""
  );
  const [engineerInChargeOffice, setEngineerInChargeOffice] = useState(project.engineerInChargeOffice || "");
  const [commencementBasis, setCommencementBasis] = useState(project.commencementBasis || "LOA_DATE");
  const [commencementTriggerDate, setCommencementTriggerDate] = useState(
    project.commencementTriggerDate ? format(new Date(project.commencementTriggerDate), "yyyy-MM-dd") : ""
  );
  const [completionPeriodMonths, setCompletionPeriodMonths] = useState(
    project.completionPeriodMonths?.toString() || ""
  );
  const [completionPeriodDays, setCompletionPeriodDays] = useState(
    project.completionPeriodDays?.toString() || ""
  );
  const [commencementDate, setCommencementDate] = useState(
    project.commencementDate ? format(new Date(project.commencementDate), "yyyy-MM-dd") : ""
  );
  const [contractualCompletionDate, setContractualCompletionDate] = useState(
    project.contractualCompletionDate
      ? format(new Date(project.contractualCompletionDate), "yyyy-MM-dd")
      : ""
  );
  const [commencementRemarks, setCommencementRemarks] = useState(project.commencementRemarks || "");
  const [governingClauseRemarks, setGoverningClauseRemarks] = useState(project.governingClauseRemarks || "");
  const [commencementRequiresReview, setCommencementRequiresReview] = useState(
    Boolean(project.commencementRequiresReview)
  );
  const [savingTerms, setSavingTerms] = useState(false);

  // Scope Form states
  const [scopeItemType, setScopeItemType] = useState<"BOQ_ITEM" | "EQUIPMENT_SUPPLY" | "SERVICE_DELIVERABLE">(
    "BOQ_ITEM"
  );
  const [scopeItemNumber, setScopeItemNumber] = useState("");
  const [scopeDescription, setScopeDescription] = useState("");
  const [scopeTechnicalSpec, setScopeTechnicalSpec] = useState("");
  const [scopeCategory, setScopeCategory] = useState("");
  const [scopeUnit, setScopeUnit] = useState("");
  const [scopeQuantity, setScopeQuantity] = useState("");
  const [scopeAcceptedRate, setScopeAcceptedRate] = useState("");
  const [scopeTotalAmount, setScopeTotalAmount] = useState("");
  const [scopeOem, setScopeOem] = useState("");
  const [scopeModel, setScopeModel] = useState("");
  const [scopeDrawing, setScopeDrawing] = useState("");
  const [scopeFrequency, setScopeFrequency] = useState("");
  const [scopeEvidence, setScopeEvidence] = useState("");
  const [scopeResponsible, setScopeResponsible] = useState("Contractor");
  const [scopeDocRef, setScopeDocRef] = useState("");
  const [savingScope, setSavingScope] = useState(false);

  // Scope Revision Form states
  const [revQty, setRevQty] = useState("");
  const [revRate, setRevRate] = useState("");
  const [revAmount, setRevAmount] = useState("");
  const [revAmendmentRef, setRevAmendmentRef] = useState("");
  const [revAmendmentReason, setRevAmendmentReason] = useState("");
  const [savingRevision, setSavingRevision] = useState(false);

  // Payment Term Form states
  const [ptMilestoneName, setPtMilestoneName] = useState("");
  const [ptSequence, setPtSequence] = useState((project.paymentTerms?.length || 0) + 1);
  const [ptPercentage, setPtPercentage] = useState("");
  const [ptFixedAmount, setPtFixedAmount] = useState("");
  const [ptCalculationBasis, setPtCalculationBasis] = useState("PERCENTAGE_OF_CONTRACT_VALUE");
  const [ptApplicableGroup, setPtApplicableGroup] = useState("");
  const [ptTriggerEvent, setPtTriggerEvent] = useState("");
  const [ptEvidence, setPtEvidence] = useState("");
  const [ptContractRef, setPtContractRef] = useState("");
  const [ptRemarks, setPtRemarks] = useState("");
  const [savingPt, setSavingPt] = useState(false);

  // Bank Guarantee Form states
  const [bgNumber, setBgNumber] = useState("");
  const [bgBank, setBgBank] = useState("");
  const [bgBranch, setBgBranch] = useState("");
  const [bgAmount, setBgAmount] = useState("");
  const [bgIssueDate, setBgIssueDate] = useState("");
  const [bgExpiryDate, setBgExpiryDate] = useState("");
  const [bgClaimExpiryDate, setBgClaimExpiryDate] = useState("");
  const [bgCategory, setBgCategory] = useState("PERFORMANCE_BG");
  const [bgRemarks, setBgRemarks] = useState("");
  const [bgFile, setBgFile] = useState<File | null>(null);
  const [savingBg, setSavingBg] = useState(false);

  // File Upload states for Terms and Documents
  const [agreementFile, setAgreementFile] = useState<File | null>(null);
  const [uploadingQuickLoa, setUploadingQuickLoa] = useState(false);
  const [uploadingQuickAgreement, setUploadingQuickAgreement] = useState(false);

  // General Package Document Attachment modal
  const [attachDocModalOpen, setAttachDocModalOpen] = useState(false);
  const [newDocFile, setNewDocFile] = useState<File | null>(null);
  const [newDocCategory, setNewDocCategory] = useState("GENERAL");
  const [newDocTitle, setNewDocTitle] = useState("");
  const [newDocDescription, setNewDocDescription] = useState("");
  const [savingNewDoc, setSavingNewDoc] = useState(false);

  // Filter for scope items
  const [scopeTypeFilter, setScopeTypeFilter] = useState<string>("ALL");

  const canManage = ["ADMIN", "MANAGEMENT", "NODAL_OFFICER"].includes(userRole);
  const isContractor = userRole === "CONTRACTOR";

  // Calculations for Scope
  const scopeItems = project.scopeItems || [];
  const filteredScopeItems =
    scopeTypeFilter === "ALL"
      ? scopeItems
      : scopeItems.filter((i: any) => i.itemType === scopeTypeFilter);
  const activeScopeItems = scopeItems.filter(
    (i: any) => i.status !== "SUPERSEDED" && i.status !== "CANCELLED" && i.status !== "DEACTIVATED"
  );
  const totalScopeAmount = activeScopeItems.reduce(
    (acc: number, i: any) => Math.round((acc + (i.totalAmount || 0)) * 100) / 100,
    0
  );
  const contractVal = project.contractValue || 0;
  const scopeDiff = Math.round((contractVal - totalScopeAmount) * 100) / 100;

  // Calculations for Payment terms
  const paymentTerms = project.paymentTerms || [];
  const activePaymentTerms = paymentTerms.filter(
    (pt: any) => pt.status !== "SUPERSEDED" && pt.isActive !== false
  );
  const totalPaymentPercent = activePaymentTerms.reduce(
    (acc: number, pt: any) => acc + (pt.percentage || 0),
    0
  );

  // Calculations for BGs
  const bankGuarantees = project.bankGuarantees || [];
  const totalBgAmount = bankGuarantees.reduce((acc: number, bg: any) => acc + (bg.amount || 0), 0);

  // Handlers
  const handleSaveTerms = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingTerms(true);
    try {
      let finalAgreementDocUrl = project.agreementDocumentUrl || null;
      if (agreementFile) {
        const fd = new FormData();
        fd.append("file", agreementFile);
        fd.append("projectId", project.id);
        fd.append("category", "SIGNED_AGREEMENT");
        fd.append("title", `Agreement - ${agreementNumber || project.title}`);
        const uploadRes = await fetch("/api/upload", { method: "POST", body: fd });
        if (uploadRes.ok) {
          const uploadData = await uploadRes.json();
          finalAgreementDocUrl = uploadData.fileUrl;
        }
      }

      const res = await fetch(`/api/projects/${project.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          agreementNumber,
          agreementDate: agreementDate ? new Date(agreementDate) : null,
          agreementDocumentUrl: finalAgreementDocUrl,
          contractCategory,
          contractDescription,
          engineerInChargeName,
          engineerInChargeDesignation,
          engineerInChargeOffice,
          commencementBasis,
          commencementTriggerDate: commencementTriggerDate ? new Date(commencementTriggerDate) : null,
          completionPeriodMonths: completionPeriodMonths ? parseFloat(completionPeriodMonths) : null,
          completionPeriodDays: completionPeriodDays ? parseInt(completionPeriodDays, 10) : null,
          commencementDate: commencementDate ? new Date(commencementDate) : null,
          contractualCompletionDate: contractualCompletionDate ? new Date(contractualCompletionDate) : null,
          commencementRemarks,
          governingClauseRemarks,
          commencementRequiresReview,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update contract terms");
      setEditTermsModalOpen(false);
      setAgreementFile(null);
      onRefresh();
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setSavingTerms(false);
    }
  };

  const handleUploadQuickLoa = async (file: File) => {
    setUploadingQuickLoa(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("projectId", project.id);
      fd.append("category", "LOA_DOCUMENT");
      fd.append("title", `LOA - ${project.loaNumber || project.title} (${file.name})`);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "Failed to upload LOA document");
      }
      onRefresh();
    } catch (err: any) {
      alert("Error uploading LOA: " + err.message);
    } finally {
      setUploadingQuickLoa(false);
    }
  };

  const handleUploadQuickAgreement = async (file: File) => {
    setUploadingQuickAgreement(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("projectId", project.id);
      fd.append("category", "SIGNED_AGREEMENT");
      fd.append("title", `Signed Agreement - ${project.agreementNumber || project.title} (${file.name})`);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "Failed to upload Agreement document");
      }
      onRefresh();
    } catch (err: any) {
      alert("Error uploading Agreement: " + err.message);
    } finally {
      setUploadingQuickAgreement(false);
    }
  };

  const handleUploadNewDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDocFile) return;
    setSavingNewDoc(true);
    try {
      const fd = new FormData();
      fd.append("file", newDocFile);
      fd.append("projectId", project.id);
      fd.append("category", newDocCategory);
      if (newDocTitle.trim()) fd.append("title", newDocTitle.trim());
      if (newDocDescription.trim()) fd.append("description", newDocDescription.trim());
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "Failed to upload document");
      }
      setAttachDocModalOpen(false);
      setNewDocFile(null);
      setNewDocTitle("");
      setNewDocDescription("");
      setNewDocCategory("GENERAL");
      onRefresh();
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setSavingNewDoc(false);
    }
  };

  const handleAddScopeItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingScope(true);
    try {
      const res = await fetch(`/api/projects/${project.id}/scope`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemType: scopeItemType,
          itemNumber: scopeItemNumber,
          description: scopeDescription,
          technicalSpecification: scopeTechnicalSpec,
          category: scopeCategory,
          unit: scopeUnit,
          quantity: scopeQuantity,
          acceptedRate: scopeAcceptedRate,
          totalAmount: scopeTotalAmount,
          oemManufacturer: scopeOem,
          modelNumber: scopeModel,
          drawingReference: scopeDrawing,
          frequency: scopeFrequency,
          expectedEvidence: scopeEvidence,
          responsibleParty: scopeResponsible,
          sourceDocumentRef: scopeDocRef,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to add scope item");
      setAddScopeModalOpen(false);
      // Reset form
      setScopeItemNumber("");
      setScopeDescription("");
      setScopeTechnicalSpec("");
      setScopeCategory("");
      setScopeUnit("");
      setScopeQuantity("");
      setScopeAcceptedRate("");
      setScopeTotalAmount("");
      setScopeOem("");
      setScopeModel("");
      setScopeDrawing("");
      setScopeFrequency("");
      setScopeEvidence("");
      setScopeDocRef("");
      onRefresh();
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setSavingScope(false);
    }
  };

  const handleOpenReviseModal = (item: any) => {
    setSelectedScopeItem(item);
    setRevQty(item.quantity?.toString() || "");
    setRevRate(item.acceptedRate?.toString() || "");
    setRevAmount(item.totalAmount?.toString() || "");
    setRevAmendmentRef("");
    setRevAmendmentReason("");
    setReviseScopeModalOpen(true);
  };

  const handleSaveRevision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedScopeItem) return;
    setSavingRevision(true);
    try {
      const res = await fetch(`/api/projects/${project.id}/scope/${selectedScopeItem.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          quantity: revQty,
          acceptedRate: revRate,
          totalAmount: revAmount,
          amendmentReference: revAmendmentRef,
          amendmentReason: revAmendmentReason,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to revise scope item");
      setReviseScopeModalOpen(false);
      setSelectedScopeItem(null);
      onRefresh();
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setSavingRevision(false);
    }
  };

  const handleDeleteScopeItem = async (itemId: string) => {
    const reason = prompt("Enter reason for superseding/deactivating this scope item (audit record preserved):");
    if (reason === null) return;
    try {
      const res = await fetch(`/api/projects/${project.id}/scope/${itemId}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reason: reason.trim() || "Contractual scope item supersession",
          amendmentReference: "Authorized Variation Order",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to supersede item");
      onRefresh();
    } catch (err: any) {
      alert("Error: " + err.message);
    }
  };

  const handleAddPaymentTerm = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPt(true);
    try {
      const res = await fetch(`/api/projects/${project.id}/payment-terms`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          milestoneName: ptMilestoneName,
          sequence: ptSequence,
          percentage: ptPercentage,
          fixedAmount: ptFixedAmount,
          calculationBasis: ptCalculationBasis,
          applicableItemGroup: ptApplicableGroup,
          triggerEvent: ptTriggerEvent,
          requiredEvidence: ptEvidence,
          contractReference: ptContractRef,
          remarks: ptRemarks,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create payment term");
      setAddPaymentTermModalOpen(false);
      setPtMilestoneName("");
      setPtPercentage("");
      setPtFixedAmount("");
      setPtTriggerEvent("");
      setPtEvidence("");
      setPtContractRef("");
      setPtRemarks("");
      onRefresh();
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setSavingPt(false);
    }
  };

  const handleDeletePaymentTerm = async (termId: string) => {
    const reason = prompt("Enter reason for superseding this payment milestone (audit record preserved):");
    if (reason === null) return;
    try {
      const res = await fetch(`/api/projects/${project.id}/payment-terms/${termId}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reason: reason.trim() || "Contractual payment schedule adjustment",
          amendmentReference: "Authorized Amendment",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to supersede payment term");
      onRefresh();
    } catch (err: any) {
      alert("Error: " + err.message);
    }
  };

  const handleAddBg = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBg(true);
    try {
      let documentUrl: string | null = null;
      if (bgFile) {
        const fd = new FormData();
        fd.append("file", bgFile);
        fd.append("projectId", project.id);
        fd.append("category", "BANK_GUARANTEE");
        fd.append("title", `BG Instrument ${bgNumber} - ${bgBank}`);
        const uploadRes = await fetch("/api/upload", { method: "POST", body: fd });
        if (uploadRes.ok) {
          const uploadData = await uploadRes.json();
          documentUrl = uploadData.fileUrl;
        }
      }

      const res = await fetch(`/api/projects/${project.id}/bank-guarantees`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bgNumber,
          issuingBank: bgBank,
          branchName: bgBranch,
          amount: bgAmount,
          issueDate: bgIssueDate || new Date().toISOString(),
          expiryDate: bgExpiryDate,
          claimExpiryDate: bgClaimExpiryDate,
          instrumentCategory: bgCategory,
          remarks: bgRemarks,
          documentUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to register Bank Guarantee");
      setAddBgModalOpen(false);
      setBgNumber("");
      setBgBank("");
      setBgBranch("");
      setBgAmount("");
      setBgIssueDate("");
      setBgExpiryDate("");
      setBgClaimExpiryDate("");
      setBgRemarks("");
      setBgFile(null);
      onRefresh();
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setSavingBg(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Workspace Header & Sub-Navigation */}
      <div className="bg-white border border-[#e3e8ee] rounded-2xl p-5 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold bg-emerald-100 text-emerald-900 border border-emerald-300 px-2.5 py-0.5 rounded-full">
                {project.code}
              </span>
              <span className="text-xs font-bold uppercase tracking-wider bg-slate-100 text-slate-800 px-2.5 py-0.5 rounded-full">
                {project.contractCategory || project.workType || "CONTRACT PACKAGE"}
              </span>
              {project.commencementRequiresReview && (
                <span className="text-xs font-bold bg-amber-100 text-amber-900 border border-amber-300 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3 text-amber-700" />
                  Clause Review Required
                </span>
              )}
            </div>
            <h2 className="text-base font-bold text-[#0d253d] mt-1.5">{project.title}</h2>
            <p className="text-xs text-[#64748d]">
              Contractual governance, scope deliverables, BOQ schedule, payment conditions and securities.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <span className="text-[10px] text-slate-400 font-bold uppercase block">Awarded Value</span>
              <span className="font-mono text-base font-bold text-emerald-800">
                ₹{contractVal.toLocaleString("en-IN")}
              </span>
            </div>
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="flex items-center gap-2 pt-3 overflow-x-auto">
          {[
            { id: "terms", label: "Contract Identity & Terms", icon: FileText },
            { id: "scope", label: `Scope & BOQ (${scopeItems.length})`, icon: Layers },
            { id: "payment_schedule", label: `Payment Schedule (${paymentTerms.length})`, icon: IndianRupee },
            { id: "securities", label: `Securities & BGs (${bankGuarantees.length})`, icon: ShieldCheck },
            { id: "documents", label: `Documents (${project.documents?.length || 0})`, icon: FileSpreadsheet },
          ].map((t) => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setSubTab(t.id as any)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer shrink-0 ${
                  active
                    ? "bg-[#0077b6] text-white font-semibold shadow-xs"
                    : "bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* SUB-TAB 1: Contract Identity & Terms */}
      {subTab === "terms" && (
        <div className="space-y-6">
          <div className="bg-white border border-[#e3e8ee] rounded-2xl p-6 shadow-xs space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-[#0d253d] flex items-center gap-2">
                <FileCheck2 className="w-4 h-4 text-emerald-700" />
                Contract Identity & Award Linkage
              </h3>
              {canManage && (
                <button
                  onClick={() => setEditTermsModalOpen(true)}
                  className="bg-[#0077b6] text-white text-xs font-semibold px-3.5 py-1.5 rounded-xl hover:bg-[#00669e] transition-all flex items-center gap-1 cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" /> Edit Contract Terms
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                <span className="text-[10px] text-slate-400 font-bold uppercase block">Awarded Contractor</span>
                <span className="font-bold text-[#0d253d] text-sm block mt-0.5">{project.contractorName}</span>
                {project.company && (
                  <span className="text-[11px] text-slate-500 block mt-0.5">{project.company.name}</span>
                )}
              </div>

              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                <span className="text-[10px] text-slate-400 font-bold uppercase block">LOA / Work Order Ref</span>
                <span className="font-mono font-bold text-[#0d253d] block mt-0.5">{project.loaNumber || "N/A"}</span>
                <span className="text-[11px] text-slate-500 block mt-0.5">
                  Date: {project.loaDate ? format(new Date(project.loaDate), "MMM dd, yyyy") : "N/A"}
                </span>
              </div>

              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                <span className="text-[10px] text-slate-400 font-bold uppercase block">Formal Agreement Ref</span>
                <span className="font-mono font-bold text-[#0d253d] block mt-0.5">
                  {project.agreementNumber || "Pending Formal Signing"}
                </span>
                <span className="text-[11px] text-slate-500 block mt-0.5">
                  Signed: {project.agreementDate ? format(new Date(project.agreementDate), "MMM dd, yyyy") : "N/A"}
                </span>
              </div>

              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                <span className="text-[10px] text-slate-400 font-bold uppercase block">Contract Value & Currency</span>
                <span className="font-mono font-bold text-emerald-800 text-sm block mt-0.5">
                  {project.currency || "INR"} ₹{contractVal.toLocaleString("en-IN")}
                </span>
                <span className="text-[10px] text-slate-500 block mt-0.5">Category: {project.contractCategory || "WORKS"}</span>
              </div>
            </div>

            {/* Consortium / JV Details */}
            {project.consortiumCompanies && project.consortiumCompanies.length > 0 && (
              <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50">
                <h4 className="text-xs font-bold text-slate-700 uppercase mb-2">Consortium / Joint Venture Partners</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {project.consortiumCompanies.map((cc: any) => (
                    <div key={cc.id} className="bg-white p-3 rounded-lg border border-slate-200 text-xs">
                      <span className="font-bold text-slate-800">{cc.company?.name || cc.companyId}</span>
                      <div className="flex items-center justify-between mt-1 text-[11px] text-slate-500">
                        <span>Role: {cc.role}</span>
                        {cc.sharePercentage !== null && (
                          <span className="font-mono font-bold text-slate-700">{cc.sharePercentage}% Share</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Contract Commencement & Duration */}
            <div className="border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <h4 className="text-xs font-bold text-[#0d253d] uppercase flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-emerald-700" />
                  Contract Commencement & Timeline Conditions
                </h4>
                {project.commencementRequiresReview && (
                  <span className="text-[11px] font-bold text-amber-800 bg-amber-50 px-2.5 py-1 rounded-md border border-amber-200">
                    Flagged for Authorised Legal/Engineering Review
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-3 text-xs">
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Commencement Basis</span>
                  <span className="font-semibold text-slate-800">{project.commencementBasis || "LOA_DATE"}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Trigger Date</span>
                  <span className="font-mono text-slate-800">
                    {project.commencementTriggerDate
                      ? format(new Date(project.commencementTriggerDate), "MMM dd, yyyy")
                      : "Same as LOA"}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Completion Period</span>
                  <span className="font-bold text-slate-800">
                    {project.completionPeriodMonths
                      ? `${project.completionPeriodMonths} Months`
                      : project.completionPeriodDays
                      ? `${project.completionPeriodDays} Days`
                      : "Recorded in Schedule"}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Confirmed Commencement</span>
                  <span className="font-mono font-bold text-slate-800">
                    {project.commencementDate
                      ? format(new Date(project.commencementDate), "MMM dd, yyyy")
                      : "Pending Confirmation"}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Contractual Completion</span>
                  <span className="font-mono font-bold text-emerald-800">
                    {project.contractualCompletionDate
                      ? format(new Date(project.contractualCompletionDate), "MMM dd, yyyy")
                      : "Pending Computation"}
                  </span>
                </div>
              </div>

              {project.governingClauseRemarks && (
                <div className="bg-amber-50/60 border border-amber-200/80 p-3 rounded-lg text-xs text-amber-900 space-y-1">
                  <span className="font-bold block text-[11px] uppercase">Governing Clause Conditions:</span>
                  <p>{project.governingClauseRemarks}</p>
                </div>
              )}

              {project.commencementRemarks && (
                <p className="text-xs text-slate-600 italic">
                  Remarks: {project.commencementRemarks}
                </p>
              )}
            </div>

            {/* Engineer-in-Charge (EIC) */}
            <div className="border border-slate-200 rounded-xl p-5 space-y-3">
              <h4 className="text-xs font-bold text-[#0d253d] uppercase flex items-center gap-2">
                <Building2 className="w-4 h-4 text-emerald-700" />
                Engineer-in-Charge & Responsible JKSPDC Officers
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Engineer-in-Charge</span>
                  <span className="font-bold text-slate-800">
                    {project.engineerInChargeName || "Executive Engineer / Chief Engineer"}
                  </span>
                  <span className="text-slate-500 block text-[11px]">
                    {project.engineerInChargeDesignation || "Designated EIC under GCC Clause 2"}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Division / Office</span>
                  <span className="font-semibold text-slate-700">
                    {project.engineerInChargeOffice || "Generation Division, Baglihar / Corporate Office"}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Parent Work Reference</span>
                  {project.work ? (
                    <a
                      href={`/works/${project.work.id}`}
                      className="text-emerald-800 font-bold hover:underline flex items-center gap-1 mt-0.5"
                    >
                      {project.work.workReference} ({project.work.title})
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  ) : (
                    <span className="text-slate-500">Standalone Project / Unlinked Work</span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 2: Scope, BOQ & Deliverables */}
      {subTab === "scope" && (
        <div className="bg-white border border-[#e3e8ee] rounded-2xl p-6 shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h3 className="text-sm font-bold text-[#0d253d] flex items-center gap-2">
                <Layers className="w-4 h-4 text-emerald-700" />
                Contract Scope & Deliverables Workspace
              </h3>
              <p className="text-xs text-[#64748d]">
                Item-wise schedule of quantities (BOQ), equipment supply schedules, and contractual deliverables.
              </p>
            </div>

            <div className="flex items-center gap-2">
              {canManage && (
                <button
                  onClick={() => setAddScopeModalOpen(true)}
                  className="bg-[#0077b6] text-white text-xs font-semibold px-3.5 py-1.5 rounded-xl hover:bg-[#00669e] transition-all flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Scope Item
                </button>
              )}
            </div>
          </div>

          {/* Scope Financial Reconciliation Overview */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
              <span className="text-[10px] text-slate-500 uppercase font-bold">Total Scope Value</span>
              <p className="text-lg font-bold font-mono text-emerald-800 mt-0.5">
                ₹{totalScopeAmount.toLocaleString("en-IN")}
              </p>
            </div>
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
              <span className="text-[10px] text-slate-500 uppercase font-bold">Awarded Contract Value</span>
              <p className="text-lg font-bold font-mono text-slate-800 mt-0.5">
                ₹{contractVal.toLocaleString("en-IN")}
              </p>
            </div>
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
              <span className="text-[10px] text-slate-500 uppercase font-bold">Reconciliation Status</span>
              <p
                className={`text-sm font-bold mt-1 ${
                  Math.abs(scopeDiff) < 1 ? "text-emerald-700" : "text-amber-700"
                }`}
              >
                {Math.abs(scopeDiff) < 1
                  ? "✓ 100% Reconciled"
                  : `Variance: ₹${Math.abs(scopeDiff).toLocaleString("en-IN")} (${
                      scopeDiff > 0 ? "Under-allocated" : "Exceeds Contract"
                    })`}
              </p>
            </div>
          </div>

          {/* Scope Type Filter */}
          <div className="flex items-center gap-2">
            {[
              { id: "ALL", label: "All Scope Items" },
              { id: "BOQ_ITEM", label: "BOQ / Schedule of Quantities" },
              { id: "EQUIPMENT_SUPPLY", label: "Equipment / Supply Items" },
              { id: "SERVICE_DELIVERABLE", label: "Deliverables & Services" },
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => setScopeTypeFilter(f.id)}
                className={`text-xs px-3 py-1 rounded-full transition-all cursor-pointer ${
                  scopeTypeFilter === f.id
                    ? "bg-slate-800 text-white font-semibold"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* Table */}
          {filteredScopeItems.length === 0 ? (
            <div className="p-12 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-200">
              No scope items registered in this category yet. Click &quot;Add Scope Item&quot; to populate BOQ items, equipment, or service deliverables.
            </div>
          ) : (
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-100/75 text-slate-700 font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3 w-16">Item No</th>
                    <th className="py-2.5 px-3 w-28">Type</th>
                    <th className="py-2.5 px-3">Description & Specification</th>
                    <th className="py-2.5 px-3 w-20 text-center">Unit</th>
                    <th className="py-2.5 px-3 w-24 text-right">Qty</th>
                    <th className="py-2.5 px-3 w-28 text-right">Accepted Rate</th>
                    <th className="py-2.5 px-3 w-32 text-right">Amount</th>
                    <th className="py-2.5 px-3 w-20 text-center">Rev</th>
                    {canManage && <th className="py-2.5 px-3 w-24 text-center">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredScopeItems.map((item: any) => (
                    <tr key={item.id} className="hover:bg-slate-50/75 transition-all">
                      <td className="py-3 px-3 font-mono font-bold text-slate-800">{item.itemNumber}</td>
                      <td className="py-3 px-3">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider block text-center ${
                            item.itemType === "BOQ_ITEM"
                              ? "bg-sky-50 text-sky-800 border border-sky-200"
                              : item.itemType === "EQUIPMENT_SUPPLY"
                              ? "bg-purple-50 text-purple-800 border border-purple-200"
                              : "bg-emerald-50 text-emerald-800 border border-emerald-200"
                          }`}
                        >
                          {item.itemType.replace("_", " ")}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2">
                          <p className={`font-semibold ${item.status === "SUPERSEDED" ? "text-slate-400 line-through" : "text-slate-900"}`}>
                            {item.description}
                          </p>
                          {item.status === "SUPERSEDED" && (
                            <span className="font-mono text-[9px] uppercase px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold border border-amber-200">
                              Superseded
                            </span>
                          )}
                        </div>
                        {item.technicalSpecification && (
                          <p className="text-[11px] text-slate-500 mt-0.5">{item.technicalSpecification}</p>
                        )}
                        {(item.oemManufacturer || item.drawingReference) && (
                          <div className="flex items-center gap-3 mt-1 text-[10px] text-slate-500 font-mono">
                            {item.oemManufacturer && <span>OEM: {item.oemManufacturer}</span>}
                            {item.drawingReference && <span>Dwg: {item.drawingReference}</span>}
                          </div>
                        )}
                        {item.expectedEvidence && (
                          <p className="text-[10px] text-slate-400 mt-0.5 italic">
                            Evidence: {item.expectedEvidence}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-3 text-center text-slate-600 font-mono">{item.unit || "—"}</td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-slate-800">
                        {item.quantity !== null ? item.quantity.toLocaleString("en-IN") : "—"}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-slate-700">
                        {item.acceptedRate !== null ? `₹${item.acceptedRate.toLocaleString("en-IN")}` : "—"}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-emerald-800">
                        {item.totalAmount !== null ? `₹${item.totalAmount.toLocaleString("en-IN")}` : "—"}
                      </td>
                      <td className="py-3 px-3 text-center">
                        <button
                          onClick={() => setRevisionHistoryItem(item)}
                          className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                          title="View revision ledger"
                        >
                          v{item.revisionNumber}
                        </button>
                      </td>
                      {canManage && (
                        <td className="py-3 px-3 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              onClick={() => handleOpenReviseModal(item)}
                              className="p-1 hover:bg-slate-200 text-slate-700 rounded cursor-pointer"
                              title="Revise item (creates revision history)"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            {item.status !== "SUPERSEDED" && (
                              <button
                                onClick={() => handleDeleteScopeItem(item.id)}
                                className="p-1 hover:bg-amber-100 text-amber-700 rounded cursor-pointer"
                                title="Supersede/deactivate item (audit history preserved)"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 3: Payment Schedule Terms */}
      {subTab === "payment_schedule" && (
        <div className="bg-white border border-[#e3e8ee] rounded-2xl p-6 shadow-xs space-y-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-bold text-[#0d253d] flex items-center gap-2">
                <IndianRupee className="w-4 h-4 text-emerald-700" />
                Agreed Contractual Payment Schedule & Terms
              </h3>
              <p className="text-xs text-[#64748d]">
                Milestone terms, percentages, trigger conditions, and mandatory supporting evidence. (Terms only, no actual RA billing execution).
              </p>
            </div>

            {canManage && (
              <button
                onClick={() => setAddPaymentTermModalOpen(true)}
                className="bg-[#0077b6] text-white text-xs font-semibold px-3.5 py-1.5 rounded-xl hover:bg-[#00669e] transition-all flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Payment Term
              </button>
            )}
          </div>

          <div className="flex items-center gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
            <div>
              <span className="text-[10px] text-slate-400 font-bold uppercase block">Total Milestone Percent</span>
              <span className="font-mono font-bold text-base text-slate-800">{totalPaymentPercent}%</span>
            </div>
            <div className="border-l border-slate-200 pl-4">
              <span className="text-[10px] text-slate-400 font-bold uppercase block">Configured Terms</span>
              <span className="font-mono font-bold text-base text-slate-800">{paymentTerms.length} Milestones</span>
            </div>
          </div>

          {paymentTerms.length === 0 ? (
            <div className="p-12 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-200">
              No contractual payment terms registered yet. Click &quot;Add Payment Term&quot; to configure the agreed milestone schedule.
            </div>
          ) : (
            <div className="space-y-3">
              {paymentTerms.map((pt: any) => {
                const isSuperseded = pt.status === "SUPERSEDED" || pt.isActive === false;
                return (
                  <div
                    key={pt.id}
                    className={`p-4 border rounded-xl transition-all flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs ${
                      isSuperseded ? "border-amber-200 bg-amber-50/40 opacity-75" : "border-slate-200 hover:bg-slate-50/50"
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-[11px] bg-slate-200 text-slate-800 px-2 py-0.5 rounded">
                          #{pt.sequence}
                        </span>
                        <h4 className={`font-bold ${isSuperseded ? "text-slate-500 line-through" : "text-slate-900"}`}>
                          {pt.milestoneName}
                        </h4>
                        {isSuperseded && (
                          <span className="font-mono text-[9px] uppercase px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold border border-amber-200">
                            Superseded
                          </span>
                        )}
                        {pt.contractReference && (
                          <span className="text-[10px] text-slate-500 italic">Ref: {pt.contractReference}</span>
                        )}
                      </div>
                      <p className="text-slate-600">
                        <span className="font-semibold text-slate-800">Trigger:</span> {pt.triggerEvent}
                      </p>
                      {pt.requiredEvidence && (
                        <p className="text-slate-500 text-[11px]">
                          <span className="font-semibold text-slate-700">Required Evidence:</span> {pt.requiredEvidence}
                        </p>
                      )}
                      {isSuperseded && pt.deactivationReason && (
                        <p className="text-[10px] text-amber-700 italic">
                          Superseded Reason: {pt.deactivationReason} (by {pt.deactivatedBy || "Officer"})
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-4 shrink-0">
                      <div className="text-right">
                        {pt.percentage !== null && (
                          <span className={`font-mono font-bold text-sm block ${isSuperseded ? "text-slate-400 line-through" : "text-emerald-800"}`}>
                            {pt.percentage}%
                          </span>
                        )}
                        {pt.fixedAmount !== null && (
                          <span className="font-mono text-xs text-slate-700 block">
                            ₹{pt.fixedAmount.toLocaleString("en-IN")}
                          </span>
                        )}
                        <span className="text-[10px] text-slate-400 block">{pt.calculationBasis}</span>
                      </div>

                      {canManage && !isSuperseded && (
                        <button
                          onClick={() => handleDeletePaymentTerm(pt.id)}
                          className="p-1.5 hover:bg-amber-100 text-amber-700 rounded cursor-pointer"
                          title="Supersede payment term (audit history preserved)"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 4: Securities & Bank Guarantees */}
      {subTab === "securities" && (
        <div className="bg-white border border-[#e3e8ee] rounded-2xl p-6 shadow-xs space-y-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-bold text-[#0d253d] flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-700" />
                Contract Securities & Bank Guarantees
              </h3>
              <p className="text-xs text-[#64748d]">
                Performance security, Additional Performance BG, Advance BG and claim period tracking.
              </p>
            </div>

            <button
              onClick={() => setAddBgModalOpen(true)}
              className="bg-[#0077b6] text-white text-xs font-semibold px-3.5 py-1.5 rounded-xl hover:bg-[#00669e] transition-all flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Register Security Instrument
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
              <span className="text-[10px] text-slate-500 uppercase font-bold">Total Securities Held</span>
              <p className="text-lg font-bold font-mono text-emerald-800 mt-0.5">
                ₹{totalBgAmount.toLocaleString("en-IN")}
              </p>
            </div>
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
              <span className="text-[10px] text-slate-500 uppercase font-bold">Active Instruments</span>
              <p className="text-lg font-bold font-mono text-slate-800 mt-0.5">{bankGuarantees.length}</p>
            </div>
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
              <span className="text-[10px] text-slate-500 uppercase font-bold">Verified Status</span>
              <p className="text-sm font-bold text-emerald-700 mt-1">
                {bankGuarantees.filter((bg: any) => bg.isVerified).length} of {bankGuarantees.length} Verified
              </p>
            </div>
          </div>

          {bankGuarantees.length === 0 ? (
            <div className="p-12 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-200">
              No securities registered for this contract package yet.
            </div>
          ) : (
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-100/75 text-slate-700 font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">BG Ref</th>
                    <th className="py-2.5 px-3">Category</th>
                    <th className="py-2.5 px-3">Issuing Bank & Branch</th>
                    <th className="py-2.5 px-3 text-right">Amount</th>
                    <th className="py-2.5 px-3">Issue Date</th>
                    <th className="py-2.5 px-3">Expiry Date</th>
                    <th className="py-2.5 px-3">Claim Expiry</th>
                    <th className="py-2.5 px-3 text-center">Verification</th>
                    <th className="py-2.5 px-3 text-center">Instrument Copy</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {bankGuarantees.map((bg: any) => (
                    <tr key={bg.id} className="hover:bg-slate-50/75 transition-all">
                      <td className="py-3 px-3 font-mono font-bold text-slate-800">{bg.bgNumber}</td>
                      <td className="py-3 px-3">
                        <span className="text-[10px] font-bold bg-slate-100 text-slate-800 px-2 py-0.5 rounded uppercase">
                          {(bg.instrumentCategory || bg.type || "PERFORMANCE_BG").replace(/_/g, " ")}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <span className="font-semibold text-slate-800 block">{bg.issuingBank}</span>
                        {bg.branchName && <span className="text-[11px] text-slate-500">{bg.branchName}</span>}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-emerald-800">
                        ₹{bg.amount?.toLocaleString("en-IN")}
                      </td>
                      <td className="py-3 px-3 font-mono text-slate-600">
                        {format(new Date(bg.issueDate), "MMM dd, yyyy")}
                      </td>
                      <td className="py-3 px-3 font-mono font-bold text-slate-800">
                        {format(new Date(bg.expiryDate), "MMM dd, yyyy")}
                      </td>
                      <td className="py-3 px-3 font-mono text-slate-600">
                        {bg.claimExpiryDate ? format(new Date(bg.claimExpiryDate), "MMM dd, yyyy") : "Standard 30 Days"}
                      </td>
                      <td className="py-3 px-3 text-center">
                        {bg.isVerified ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                            <Check className="w-3 h-3 text-emerald-600" /> Verified
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                            Pending Verification
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-center">
                        {bg.documentUrl ? (
                          <a
                            href={bg.documentUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0077b6] hover:underline bg-blue-50 px-2.5 py-1 rounded-md border border-blue-200"
                          >
                            <Paperclip className="w-3 h-3" /> View Instrument
                          </a>
                        ) : (
                          <span className="text-[11px] text-slate-400 italic">No scan</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 5: Package-Level Documents */}
      {subTab === "documents" && (
        <div className="bg-white border border-[#e3e8ee] rounded-2xl p-6 shadow-xs space-y-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-bold text-[#0d253d] flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-[#0077b6]" />
                Contractual Document Repositories & Reference Archives
              </h3>
              <p className="text-xs text-[#64748d]">
                Structured links to signed agreement, LOA, accepted BOQ, drawings, and contractual addenda.
              </p>
            </div>
            <button
              onClick={() => setAttachDocModalOpen(true)}
              className="bg-[#0077b6] hover:bg-[#00669e] text-white text-xs font-semibold px-3.5 py-1.5 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Upload className="w-3.5 h-3.5" /> Attach Document
            </button>
          </div>

          {/* Key Reference Cards: LOA, Agreement, Tender */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            {/* LOA Card */}
            {(() => {
              const loaDoc = (project.documents || []).find(
                (d: any) => d.category === "LOA_DOCUMENT" || d.category === "LOA"
              );
              const effectiveLoaUrl = project.loaDocumentUrl || loaDoc?.fileUrl;

              return (
                <div className="border border-slate-200 p-4 rounded-xl space-y-3 bg-slate-50 flex flex-col justify-between">
                  <div className="space-y-1">
                    <span className="font-bold text-slate-800 block text-xs">Letter of Award (LOA)</span>
                    <p className="text-slate-600 text-[11px]">
                      Ref: {project.loaNumber || "N/A"} ({project.loaDate ? format(new Date(project.loaDate), "MMM dd, yyyy") : "N/A"})
                    </p>
                    {effectiveLoaUrl ? (
                      <div className="flex items-center gap-2 pt-1">
                        <a
                          href={effectiveLoaUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#0077b6] font-bold hover:underline inline-flex items-center gap-1.5 bg-blue-50 px-2.5 py-1 rounded border border-blue-200"
                        >
                          <Paperclip className="w-3 h-3" /> View Uploaded LOA <ExternalLink className="w-3 h-3" />
                        </a>
                        <a
                          href={effectiveLoaUrl}
                          download
                          className="p-1 border border-slate-200 rounded text-slate-600 hover:bg-white"
                          title="Download LOA"
                        >
                          <Download className="w-3 h-3" />
                        </a>
                      </div>
                    ) : (
                      <span className="text-slate-400 italic text-[11px] block">No direct file uploaded</span>
                    )}
                  </div>

                  <div className="pt-2 border-t border-slate-200/80">
                    <label className="text-[10px] text-slate-500 uppercase font-bold block mb-1">
                      {effectiveLoaUrl ? "Replace LOA Document" : "Upload LOA Document"}
                    </label>
                    <input
                      type="file"
                      accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
                      disabled={uploadingQuickLoa}
                      onChange={(e) => {
                        if (e.target.files && e.target.files[0]) {
                          handleUploadQuickLoa(e.target.files[0]);
                        }
                      }}
                      className="w-full text-[11px] text-slate-500 file:mr-2 file:py-1 file:px-2.5 file:rounded-md file:border-0 file:text-[11px] file:font-semibold file:bg-blue-50 file:text-[#0077b6] hover:file:bg-blue-100 cursor-pointer"
                    />
                    {uploadingQuickLoa && (
                      <p className="text-[11px] text-[#0077b6] flex items-center gap-1 mt-1 font-medium">
                        <Loader2 className="w-3 h-3 animate-spin" /> Uploading LOA...
                      </p>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* Signed Agreement Card */}
            {(() => {
              const agrDoc = (project.documents || []).find(
                (d: any) => d.category === "SIGNED_AGREEMENT" || d.category === "AGREEMENT"
              );
              const effectiveAgreementUrl = project.agreementDocumentUrl || agrDoc?.fileUrl;

              return (
                <div className="border border-slate-200 p-4 rounded-xl space-y-3 bg-slate-50 flex flex-col justify-between">
                  <div className="space-y-1">
                    <span className="font-bold text-slate-800 block text-xs">Signed Formal Agreement</span>
                    <p className="text-slate-600 text-[11px]">
                      Agreement No: {project.agreementNumber || "Pending Signing"}
                    </p>
                    {effectiveAgreementUrl ? (
                      <div className="flex items-center gap-2 pt-1">
                        <a
                          href={effectiveAgreementUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#0077b6] font-bold hover:underline inline-flex items-center gap-1.5 bg-blue-50 px-2.5 py-1 rounded border border-blue-200"
                        >
                          <Paperclip className="w-3 h-3" /> View Signed Agreement <ExternalLink className="w-3 h-3" />
                        </a>
                        <a
                          href={effectiveAgreementUrl}
                          download
                          className="p-1 border border-slate-200 rounded text-slate-600 hover:bg-white"
                          title="Download Agreement"
                        >
                          <Download className="w-3 h-3" />
                        </a>
                      </div>
                    ) : (
                      <span className="text-slate-400 italic text-[11px] block">No document attached</span>
                    )}
                  </div>

                  <div className="pt-2 border-t border-slate-200/80">
                    <label className="text-[10px] text-slate-500 uppercase font-bold block mb-1">
                      {effectiveAgreementUrl ? "Replace Agreement Document" : "Upload Agreement Document"}
                    </label>
                    <input
                      type="file"
                      accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
                      disabled={uploadingQuickAgreement}
                      onChange={(e) => {
                        if (e.target.files && e.target.files[0]) {
                          handleUploadQuickAgreement(e.target.files[0]);
                        }
                      }}
                      className="w-full text-[11px] text-slate-500 file:mr-2 file:py-1 file:px-2.5 file:rounded-md file:border-0 file:text-[11px] file:font-semibold file:bg-blue-50 file:text-[#0077b6] hover:file:bg-blue-100 cursor-pointer"
                    />
                    {uploadingQuickAgreement && (
                      <p className="text-[11px] text-[#0077b6] flex items-center gap-1 mt-1 font-medium">
                        <Loader2 className="w-3 h-3 animate-spin" /> Uploading Agreement...
                      </p>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* Parent Tender Link Card */}
            <div className="border border-slate-200 p-4 rounded-xl space-y-2 bg-slate-50 flex flex-col justify-between">
              <div>
                <span className="font-bold text-slate-800 block text-xs">Parent Tender Link</span>
                {project.tender ? (
                  <div className="mt-1">
                    <p className="text-slate-800 font-bold">{project.tender.nitNumber || project.tender.tenderReference}</p>
                    <p className="text-[11px] text-slate-500">{project.tender.title}</p>
                    <a
                      href={`/tenders/${project.tender.id}`}
                      className="text-[#0077b6] font-bold hover:underline inline-flex items-center gap-1 mt-2 text-xs"
                    >
                      View Tender Proceedings <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                ) : (
                  <span className="text-slate-400 italic block mt-1">Direct award / No linked tender</span>
                )}
              </div>
            </div>
          </div>

          {/* All Attached Documents & Files Table (Fixes: "doc 1 was attached but can't see") */}
          <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white shadow-xs">
            <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h4 className="text-xs font-bold text-slate-900 flex items-center gap-2 uppercase tracking-wider">
                  <FileText className="w-4 h-4 text-[#0077b6]" />
                  Package Documents & Attached Instruments Ledger ({(project.documents || []).length})
                </h4>
                <p className="text-[11px] text-slate-500">
                  Comprehensive listing of all files, LOAs, signed agreements, Bank Guarantee scans, and technical documents attached to this project.
                </p>
              </div>
              <button
                onClick={() => setAttachDocModalOpen(true)}
                className="bg-[#0077b6] hover:bg-[#00669e] text-white text-xs font-semibold px-3 py-1.5 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Upload className="w-3.5 h-3.5" /> Attach Document
              </button>
            </div>

            {(!project.documents || project.documents.length === 0) ? (
              <div className="p-12 text-center text-xs text-slate-500 space-y-3">
                <div className="w-12 h-12 rounded-full bg-blue-50 text-[#0077b6] flex items-center justify-center mx-auto">
                  <FileText className="w-6 h-6" />
                </div>
                <p className="font-semibold text-slate-700">No documents attached yet</p>
                <p className="text-slate-500 max-w-sm mx-auto text-[11px]">
                  Attach scanned agreements, LOA copies, bank guarantee instruments, drawings, or technical documents.
                </p>
                <button
                  onClick={() => setAttachDocModalOpen(true)}
                  className="bg-[#0077b6] text-white text-xs font-semibold px-4 py-2 rounded-xl hover:bg-[#00669e] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" /> Upload First Document
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-100/75 text-slate-700 font-bold border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-3">Document Title / File</th>
                      <th className="py-2.5 px-3">Category</th>
                      <th className="py-2.5 px-3">File Size</th>
                      <th className="py-2.5 px-3">Uploaded Date</th>
                      <th className="py-2.5 px-3">Uploaded By</th>
                      <th className="py-2.5 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {project.documents.map((doc: any) => {
                      const catLabel = (doc.category || "GENERAL").replace(/_/g, " ");
                      const isLoa = doc.category === "LOA_DOCUMENT" || doc.category === "LOA";
                      const isAgr = doc.category === "SIGNED_AGREEMENT" || doc.category === "AGREEMENT";
                      const isBg = doc.category === "BANK_GUARANTEE";

                      return (
                        <tr key={doc.id} className="hover:bg-slate-50/75 transition-all">
                          <td className="py-3 px-3">
                            <div className="flex items-start gap-2">
                              <FileText className="w-4 h-4 text-[#0077b6] mt-0.5 shrink-0" />
                              <div>
                                <span className="font-bold text-slate-800 block text-xs">{doc.title}</span>
                                {doc.description && <p className="text-[11px] text-slate-500 mt-0.5">{doc.description}</p>}
                                <span className="text-[10px] text-slate-400 font-mono break-all">{doc.fileUrl}</span>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                                isLoa
                                  ? "bg-blue-100 text-blue-800"
                                  : isAgr
                                  ? "bg-indigo-100 text-indigo-800"
                                  : isBg
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-slate-100 text-slate-700"
                              }`}
                            >
                              {catLabel}
                            </span>
                          </td>
                          <td className="py-3 px-3 font-mono text-slate-600">
                            {doc.fileSize ? `${(doc.fileSize / 1024).toFixed(1)} KB` : "—"}
                          </td>
                          <td className="py-3 px-3 text-slate-600">
                            {doc.createdAt ? format(new Date(doc.createdAt), "MMM dd, yyyy HH:mm") : "—"}
                          </td>
                          <td className="py-3 px-3 text-slate-700">
                            <span className="font-semibold block">{doc.uploadedBy?.name || "System"}</span>
                            <span className="text-[10px] text-slate-400">{doc.uploadedBy?.role || "Staff"}</span>
                          </td>
                          <td className="py-3 px-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <a
                                href={doc.fileUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#0077b6]/10 text-[#0077b6] hover:bg-[#0077b6]/20 font-bold text-xs transition-colors"
                              >
                                <Eye className="w-3.5 h-3.5" /> View
                              </a>
                              <a
                                href={doc.fileUrl}
                                download={doc.title}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 text-slate-700 hover:bg-slate-100 text-xs transition-colors"
                                title="Download file"
                              >
                                <Download className="w-3.5 h-3.5" />
                              </a>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL 1: Edit Contract Terms */}
      {editTermsModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-sm font-bold text-slate-900">Edit Package Contractual Terms & Timeline</h3>
              <button
                onClick={() => setEditTermsModalOpen(false)}
                className="p-1 hover:bg-slate-100 rounded-full cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveTerms} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Agreement Number</label>
                  <input
                    type="text"
                    value={agreementNumber}
                    onChange={(e) => setAgreementNumber(e.target.value)}
                    placeholder="e.g. JKSPDC/CE/AGR/2026/04"
                    className="w-full border rounded-lg p-2 font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Agreement Signing Date</label>
                  <input
                    type="date"
                    value={agreementDate}
                    onChange={(e) => setAgreementDate(e.target.value)}
                    className="w-full border rounded-lg p-2 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Signed Agreement Scan (PDF or Image)</label>
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      setAgreementFile(e.target.files[0]);
                    }
                  }}
                  className="w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-[#0077b6] hover:file:bg-blue-100 border border-slate-200 rounded-lg p-1.5"
                />
                {agreementFile ? (
                  <p className="text-[11px] text-emerald-700 mt-1 font-medium flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    Selected agreement file: {agreementFile.name} ({(agreementFile.size / 1024).toFixed(1)} KB)
                  </p>
                ) : project.agreementDocumentUrl ? (
                  <p className="text-[11px] text-slate-500 mt-1">
                    Attached file:{" "}
                    <a
                      href={project.agreementDocumentUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[#0077b6] font-semibold underline"
                    >
                      View current signed agreement
                    </a>
                  </p>
                ) : null}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Contract Category</label>
                  <Select
                    value={contractCategory}
                    onChange={(e) => setContractCategory(e.target.value)}
                    className="w-full"
                    triggerClassName="w-full border rounded-lg p-2 font-medium"
                    aria-label="Contract Category"
                  >
                    <option value="CIVIL">CIVIL</option>
                    <option value="E_AND_M">E&M / ELECTRICAL</option>
                    <option value="HYDRO_MECHANICAL">HYDRO-MECHANICAL</option>
                    <option value="SITC">SITC</option>
                    <option value="CONSULTANCY">CONSULTANCY</option>
                    <option value="IT_SYSTEMS">IT & SYSTEMS</option>
                    <option value="AMC">AMC & MAINTENANCE</option>
                    <option value="SUPPLY">EQUIPMENT SUPPLY</option>
                  </Select>
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Commencement Basis</label>
                  <Select
                    value={commencementBasis}
                    onChange={(e) => setCommencementBasis(e.target.value)}
                    className="w-full"
                    triggerClassName="w-full border rounded-lg p-2 font-medium"
                    aria-label="Commencement Basis"
                  >
                    <option value="LOA_DATE">Date of Letter of Award (LOA)</option>
                    <option value="AGREEMENT_DATE">Date of Agreement Signing</option>
                    <option value="SITE_HANDOVER">Date of Site Handover</option>
                    <option value="SPECIAL_TRIGGER">Special Recorded Trigger</option>
                    <option value="OTHER">Other Contractual Basis</option>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Trigger Date</label>
                  <input
                    type="date"
                    value={commencementTriggerDate}
                    onChange={(e) => setCommencementTriggerDate(e.target.value)}
                    className="w-full border rounded-lg p-2 font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Completion Months</label>
                  <input
                    type="number"
                    step="0.5"
                    value={completionPeriodMonths}
                    onChange={(e) => setCompletionPeriodMonths(e.target.value)}
                    placeholder="e.g. 18"
                    className="w-full border rounded-lg p-2 font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Completion Days</label>
                  <input
                    type="number"
                    value={completionPeriodDays}
                    onChange={(e) => setCompletionPeriodDays(e.target.value)}
                    placeholder="e.g. 540"
                    className="w-full border rounded-lg p-2 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Confirmed Commencement Date</label>
                  <input
                    type="date"
                    value={commencementDate}
                    onChange={(e) => setCommencementDate(e.target.value)}
                    className="w-full border rounded-lg p-2 font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Contractual Completion Date</label>
                  <input
                    type="date"
                    value={contractualCompletionDate}
                    onChange={(e) => setContractualCompletionDate(e.target.value)}
                    className="w-full border rounded-lg p-2 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Engineer-in-Charge Name</label>
                  <input
                    type="text"
                    value={engineerInChargeName}
                    onChange={(e) => setEngineerInChargeName(e.target.value)}
                    placeholder="e.g. Er. Rajesh Gupta"
                    className="w-full border rounded-lg p-2"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">EIC Designation</label>
                  <input
                    type="text"
                    value={engineerInChargeDesignation}
                    onChange={(e) => setEngineerInChargeDesignation(e.target.value)}
                    placeholder="e.g. Executive Engineer"
                    className="w-full border rounded-lg p-2"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">EIC Office / Division</label>
                  <input
                    type="text"
                    value={engineerInChargeOffice}
                    onChange={(e) => setEngineerInChargeOffice(e.target.value)}
                    placeholder="e.g. Baglihar Division"
                    className="w-full border rounded-lg p-2"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Governing Clause Conditions</label>
                <textarea
                  value={governingClauseRemarks}
                  onChange={(e) => setGoverningClauseRemarks(e.target.value)}
                  rows={2}
                  placeholder="Record precedence between GCC/SCC/LOA or specific governing time conditions..."
                  className="w-full border rounded-lg p-2"
                />
              </div>

              <div className="flex items-center gap-2 p-2.5 bg-amber-50 border border-amber-200 rounded-lg">
                <input
                  type="checkbox"
                  id="reqRevCheck"
                  checked={commencementRequiresReview}
                  onChange={(e) => setCommencementRequiresReview(e.target.checked)}
                  className="rounded"
                />
                <label htmlFor="reqRevCheck" className="text-amber-900 font-semibold cursor-pointer">
                  Flag conflicting clause for authorised review
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t">
                <button
                  type="button"
                  onClick={() => setEditTermsModalOpen(false)}
                  className="px-4 py-2 border rounded-lg text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingTerms}
                  className="px-5 py-2 bg-[#0077b6] text-white font-semibold rounded-xl hover:bg-[#00669e] transition disabled:opacity-50 cursor-pointer"
                >
                  {savingTerms ? "Saving Terms..." : "Save Contract Terms"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Add Scope Item */}
      {addScopeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-sm font-bold text-slate-900">Add Package Scope Item</h3>
              <button
                onClick={() => setAddScopeModalOpen(false)}
                className="p-1 hover:bg-slate-100 rounded-full cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddScopeItem} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Item Category / Type</label>
                  <Select
                    value={scopeItemType}
                    onChange={(e: any) => setScopeItemType(e.target.value)}
                    className="w-full"
                    triggerClassName="w-full border rounded-lg p-2 font-bold"
                    aria-label="Item Category or Type"
                  >
                    <option value="BOQ_ITEM">BOQ / Schedule Item (Civil/Quantity)</option>
                    <option value="EQUIPMENT_SUPPLY">Equipment / Supply Item (E&M/IT)</option>
                    <option value="SERVICE_DELIVERABLE">Service / Deliverable (SITC/Consultancy/AMC)</option>
                  </Select>
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Item Reference Number *</label>
                  <input
                    type="text"
                    required
                    value={scopeItemNumber}
                    onChange={(e) => setScopeItemNumber(e.target.value)}
                    placeholder="e.g. 1.01, EQ-01, DEL-01"
                    className="w-full border rounded-lg p-2 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Description *</label>
                <textarea
                  required
                  rows={2}
                  value={scopeDescription}
                  onChange={(e) => setScopeDescription(e.target.value)}
                  placeholder="Full scope item description..."
                  className="w-full border rounded-lg p-2"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Technical Specification</label>
                <textarea
                  rows={2}
                  value={scopeTechnicalSpec}
                  onChange={(e) => setScopeTechnicalSpec(e.target.value)}
                  placeholder="Grade, metallurgy, ISO standard, electrical rating, etc."
                  className="w-full border rounded-lg p-2"
                />
              </div>

              {scopeItemType === "BOQ_ITEM" && (
                <div className="grid grid-cols-4 gap-2">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Unit</label>
                    <input
                      type="text"
                      value={scopeUnit}
                      onChange={(e) => setScopeUnit(e.target.value)}
                      placeholder="cum, sqm, MT"
                      className="w-full border rounded-lg p-2"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Contract Qty</label>
                    <input
                      type="number"
                      step="any"
                      value={scopeQuantity}
                      onChange={(e) => {
                        setScopeQuantity(e.target.value);
                        if (e.target.value && scopeAcceptedRate) {
                          setScopeTotalAmount(
                            (parseFloat(e.target.value) * parseFloat(scopeAcceptedRate)).toString()
                          );
                        }
                      }}
                      className="w-full border rounded-lg p-2 font-mono"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Accepted Rate (₹)</label>
                    <input
                      type="number"
                      step="any"
                      value={scopeAcceptedRate}
                      onChange={(e) => {
                        setScopeAcceptedRate(e.target.value);
                        if (e.target.value && scopeQuantity) {
                          setScopeTotalAmount(
                            (parseFloat(scopeQuantity) * parseFloat(e.target.value)).toString()
                          );
                        }
                      }}
                      className="w-full border rounded-lg p-2 font-mono"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Total Amount (₹)</label>
                    <input
                      type="number"
                      step="any"
                      value={scopeTotalAmount}
                      onChange={(e) => setScopeTotalAmount(e.target.value)}
                      className="w-full border rounded-lg p-2 font-mono font-bold text-emerald-800"
                    />
                  </div>
                </div>
              )}

              {scopeItemType === "EQUIPMENT_SUPPLY" && (
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Manufacturer / OEM</label>
                    <input
                      type="text"
                      value={scopeOem}
                      onChange={(e) => setScopeOem(e.target.value)}
                      placeholder="e.g. BHEL, ABB, Voith"
                      className="w-full border rounded-lg p-2"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Model / Rating</label>
                    <input
                      type="text"
                      value={scopeModel}
                      onChange={(e) => setScopeModel(e.target.value)}
                      placeholder="e.g. 150MW Francis"
                      className="w-full border rounded-lg p-2"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Drawing Ref</label>
                    <input
                      type="text"
                      value={scopeDrawing}
                      onChange={(e) => setScopeDrawing(e.target.value)}
                      placeholder="e.g. DWG-HYD-04"
                      className="w-full border rounded-lg p-2 font-mono"
                    />
                  </div>
                </div>
              )}

              {scopeItemType === "SERVICE_DELIVERABLE" && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Expected Evidence / Deliverable</label>
                    <input
                      type="text"
                      value={scopeEvidence}
                      onChange={(e) => setScopeEvidence(e.target.value)}
                      placeholder="e.g. Inception Report, Test Certificate"
                      className="w-full border rounded-lg p-2"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Frequency</label>
                    <input
                      type="text"
                      value={scopeFrequency}
                      onChange={(e) => setScopeFrequency(e.target.value)}
                      placeholder="e.g. Monthly, Quarterly, Milestone"
                      className="w-full border rounded-lg p-2"
                    />
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-3 border-t">
                <button
                  type="button"
                  onClick={() => setAddScopeModalOpen(false)}
                  className="px-4 py-2 border rounded-lg text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingScope}
                  className="px-5 py-2 bg-[#0077b6] text-white font-semibold rounded-xl hover:bg-[#00669e] transition disabled:opacity-50 cursor-pointer"
                >
                  {savingScope ? "Adding Item..." : "Save Scope Item"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: Revise Scope Item */}
      {reviseScopeModalOpen && selectedScopeItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Revise Scope Item</h3>
                <p className="text-xs text-slate-500 font-mono">
                  {selectedScopeItem.itemNumber}: {selectedScopeItem.description}
                </p>
              </div>
              <button
                onClick={() => setReviseScopeModalOpen(false)}
                className="p-1 hover:bg-slate-100 rounded-full cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveRevision} className="space-y-4 text-xs">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Revised Qty</label>
                  <input
                    type="number"
                    step="any"
                    value={revQty}
                    onChange={(e) => {
                      setRevQty(e.target.value);
                      if (e.target.value && revRate) {
                        setRevAmount((parseFloat(e.target.value) * parseFloat(revRate)).toString());
                      }
                    }}
                    className="w-full border rounded-lg p-2 font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Revised Rate (₹)</label>
                  <input
                    type="number"
                    step="any"
                    value={revRate}
                    onChange={(e) => {
                      setRevRate(e.target.value);
                      if (e.target.value && revQty) {
                        setRevAmount((parseFloat(revQty) * parseFloat(e.target.value)).toString());
                      }
                    }}
                    className="w-full border rounded-lg p-2 font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Revised Amount (₹)</label>
                  <input
                    type="number"
                    step="any"
                    value={revAmount}
                    onChange={(e) => setRevAmount(e.target.value)}
                    className="w-full border rounded-lg p-2 font-mono font-bold text-emerald-800"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Amendment Reference *</label>
                <input
                  type="text"
                  required
                  value={revAmendmentRef}
                  onChange={(e) => setRevAmendmentRef(e.target.value)}
                  placeholder="e.g. Addendum No. 1 / Variation Order VO-03"
                  className="w-full border rounded-lg p-2 font-mono"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Reason for Revision *</label>
                <textarea
                  required
                  rows={2}
                  value={revAmendmentReason}
                  onChange={(e) => setRevAmendmentReason(e.target.value)}
                  placeholder="Justification as per technical sanction or site condition change..."
                  className="w-full border rounded-lg p-2"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t">
                <button
                  type="button"
                  onClick={() => setReviseScopeModalOpen(false)}
                  className="px-4 py-2 border rounded-lg text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingRevision}
                  className="px-5 py-2 bg-[#0077b6] text-white font-semibold rounded-xl hover:bg-[#00669e] transition disabled:opacity-50 cursor-pointer"
                >
                  {savingRevision ? "Saving Revision..." : "Save Scope Revision"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 4: Revision History Modal */}
      {revisionHistoryItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <History className="w-4 h-4 text-emerald-700" />
                  Item Revision Ledger
                </h3>
                <p className="text-xs text-slate-500 font-mono">
                  {revisionHistoryItem.itemNumber}: {revisionHistoryItem.description}
                </p>
              </div>
              <button
                onClick={() => setRevisionHistoryItem(null)}
                className="p-1 hover:bg-slate-100 rounded-full cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 max-h-[60vh] overflow-y-auto text-xs">
              {(!revisionHistoryItem.revisions || revisionHistoryItem.revisions.length === 0) ? (
                <p className="text-slate-500 italic p-4 text-center">No revision history records available.</p>
              ) : (
                revisionHistoryItem.revisions.map((rev: any) => (
                  <div key={rev.id} className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5">
                    <div className="flex items-center justify-between font-bold">
                      <span className="font-mono bg-emerald-100 text-emerald-900 px-2 py-0.5 rounded text-[10px]">
                        Revision #{rev.revisionNumber} ({rev.changeType})
                      </span>
                      <span className="text-slate-400 font-mono text-[10px]">
                        {format(new Date(rev.createdAt), "MMM dd, yyyy HH:mm")}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-[11px] pt-1">
                      <div>
                        <span className="text-slate-400 block">Prev Qty / Rate:</span>
                        <span className="font-mono text-slate-700">
                          {rev.previousQuantity ?? "—"} @ ₹{rev.previousRate ?? "—"}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">New Qty / Rate:</span>
                        <span className="font-mono text-emerald-800 font-bold">
                          {rev.newQuantity ?? "—"} @ ₹{rev.newRate ?? "—"}
                        </span>
                      </div>
                    </div>

                    <p className="text-slate-700 text-[11px] pt-1 border-t border-slate-200">
                      <span className="font-semibold">Reason:</span> {rev.reason} (Ref: {rev.amendmentRef})
                    </p>
                    <p className="text-slate-400 text-[10px]">
                      Authorized by: <span className="font-semibold text-slate-600">{rev.authorizedBy}</span>
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL 5: Add Payment Term */}
      {addPaymentTermModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-sm font-bold text-slate-900">Add Contractual Payment Term</h3>
              <button
                onClick={() => setAddPaymentTermModalOpen(false)}
                className="p-1 hover:bg-slate-100 rounded-full cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddPaymentTerm} className="space-y-4 text-xs">
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="font-bold text-slate-700 block mb-1">Milestone / Event Name *</label>
                  <input
                    type="text"
                    required
                    value={ptMilestoneName}
                    onChange={(e) => setPtMilestoneName(e.target.value)}
                    placeholder="e.g. Mobilization Advance, Delivery of Runners"
                    className="w-full border rounded-lg p-2"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Seq #</label>
                  <input
                    type="number"
                    value={ptSequence}
                    onChange={(e) => setPtSequence(parseInt(e.target.value, 10))}
                    className="w-full border rounded-lg p-2 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Percentage (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={ptPercentage}
                    onChange={(e) => setPtPercentage(e.target.value)}
                    placeholder="e.g. 10.0"
                    className="w-full border rounded-lg p-2 font-mono font-bold text-emerald-800"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Fixed Amount (₹, if applicable)</label>
                  <input
                    type="number"
                    value={ptFixedAmount}
                    onChange={(e) => setPtFixedAmount(e.target.value)}
                    placeholder="Optional fixed amount"
                    className="w-full border rounded-lg p-2 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Triggering Condition / Event *</label>
                <textarea
                  required
                  rows={2}
                  value={ptTriggerEvent}
                  onChange={(e) => setPtTriggerEvent(e.target.value)}
                  placeholder="e.g. Successful site delivery & receipt of OEM material test certificates..."
                  className="w-full border rounded-lg p-2"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Required Supporting Evidence</label>
                <input
                  type="text"
                  value={ptEvidence}
                  onChange={(e) => setPtEvidence(e.target.value)}
                  placeholder="e.g. CRC, OEM Warranty Card, Inspection Clearance"
                  className="w-full border rounded-lg p-2"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Contract Clause Reference</label>
                  <input
                    type="text"
                    value={ptContractRef}
                    onChange={(e) => setPtContractRef(e.target.value)}
                    placeholder="e.g. Clause 14.1 of GCC"
                    className="w-full border rounded-lg p-2"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Applicable Item Group</label>
                  <input
                    type="text"
                    value={ptApplicableGroup}
                    onChange={(e) => setPtApplicableGroup(e.target.value)}
                    placeholder="e.g. Supply Portion / All Items"
                    className="w-full border rounded-lg p-2"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t">
                <button
                  type="button"
                  onClick={() => setAddPaymentTermModalOpen(false)}
                  className="px-4 py-2 border rounded-lg text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPt}
                  className="px-5 py-2 bg-[#0077b6] text-white font-semibold rounded-xl hover:bg-[#00669e] transition disabled:opacity-50 cursor-pointer"
                >
                  {savingPt ? "Saving Term..." : "Save Payment Term"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 6: Register Bank Guarantee */}
      {addBgModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-sm font-bold text-slate-900">Register Security / Bank Guarantee</h3>
              <button
                onClick={() => setAddBgModalOpen(false)}
                className="p-1 hover:bg-slate-100 rounded-full cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddBg} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Instrument Ref / BG No *</label>
                  <input
                    type="text"
                    required
                    value={bgNumber}
                    onChange={(e) => setBgNumber(e.target.value)}
                    placeholder="e.g. BG-SBI-2026-902"
                    className="w-full border rounded-lg p-2 font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Security Category</label>
                  <Select
                    value={bgCategory}
                    onChange={(e) => setBgCategory(e.target.value)}
                    className="w-full"
                    triggerClassName="w-full border rounded-lg p-2 font-medium"
                    aria-label="Security Category"
                  >
                    <option value="PERFORMANCE_BG">Performance Bank Guarantee (PBG)</option>
                    <option value="ADDITIONAL_PERFORMANCE_SECURITY">Additional Performance Security</option>
                    <option value="ADVANCE_BG">Mobilization Advance BG</option>
                    <option value="RETENTION_SECURITY">Retention Money Guarantee</option>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Issuing Bank *</label>
                  <input
                    type="text"
                    required
                    value={bgBank}
                    onChange={(e) => setBgBank(e.target.value)}
                    placeholder="e.g. State Bank of India"
                    className="w-full border rounded-lg p-2"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Branch Name</label>
                  <input
                    type="text"
                    value={bgBranch}
                    onChange={(e) => setBgBranch(e.target.value)}
                    placeholder="e.g. Residency Road, Srinagar"
                    className="w-full border rounded-lg p-2"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Amount (₹) *</label>
                <input
                  type="number"
                  required
                  step="any"
                  value={bgAmount}
                  onChange={(e) => setBgAmount(e.target.value)}
                  placeholder="e.g. 5000000"
                  className="w-full border rounded-lg p-2 font-mono font-bold text-emerald-800"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Issue Date</label>
                  <input
                    type="date"
                    value={bgIssueDate}
                    onChange={(e) => setBgIssueDate(e.target.value)}
                    className="w-full border rounded-lg p-2 font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Expiry Date *</label>
                  <input
                    type="date"
                    required
                    value={bgExpiryDate}
                    onChange={(e) => setBgExpiryDate(e.target.value)}
                    className="w-full border rounded-lg p-2 font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Claim Expiry Date</label>
                  <input
                    type="date"
                    value={bgClaimExpiryDate}
                    onChange={(e) => setBgClaimExpiryDate(e.target.value)}
                    className="w-full border rounded-lg p-2 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  Bank Guarantee / Security Instrument Scan (PDF or Image)
                </label>
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      setBgFile(e.target.files[0]);
                    }
                  }}
                  className="w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-[#0077b6] hover:file:bg-blue-100 border border-slate-200 rounded-lg p-1.5"
                />
                {bgFile && (
                  <p className="text-[11px] text-emerald-700 mt-1 font-medium flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    Selected instrument scan: {bgFile.name} ({(bgFile.size / 1024).toFixed(1)} KB)
                  </p>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t">
                <button
                  type="button"
                  onClick={() => setAddBgModalOpen(false)}
                  className="px-4 py-2 border rounded-lg text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingBg}
                  className="px-5 py-2 bg-[#0077b6] text-white font-semibold rounded-xl hover:bg-[#00669e] transition disabled:opacity-50 cursor-pointer"
                >
                  {savingBg ? "Registering..." : "Register Guarantee"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 7: Attach General Document */}
      {attachDocModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Upload className="w-4 h-4 text-[#0077b6]" /> Attach Document to Package
              </h3>
              <button
                onClick={() => setAttachDocModalOpen(false)}
                className="p-1 hover:bg-slate-100 rounded-full cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleUploadNewDocument} className="space-y-4 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Select File (PDF, Image, Doc) *</label>
                <input
                  type="file"
                  required
                  accept=".pdf,.png,.jpg,.jpeg,.doc,.docx,.xls,.xlsx"
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      const f = e.target.files[0];
                      setNewDocFile(f);
                      if (!newDocTitle) setNewDocTitle(f.name);
                    }
                  }}
                  className="w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-[#0077b6] hover:file:bg-blue-100 border border-slate-200 rounded-lg p-1.5"
                />
                {newDocFile && (
                  <p className="text-[11px] text-emerald-700 mt-1 font-medium flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    Selected: {newDocFile.name} ({(newDocFile.size / 1024).toFixed(1)} KB)
                  </p>
                )}
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Document Category *</label>
                <Select
                  value={newDocCategory}
                  onChange={(e) => setNewDocCategory(e.target.value)}
                  className="w-full"
                  triggerClassName="w-full border rounded-lg p-2 font-medium"
                  aria-label="Document Category"
                >
                  <option value="GENERAL">General Contractual Document</option>
                  <option value="LOA_DOCUMENT">Letter of Award (LOA)</option>
                  <option value="SIGNED_AGREEMENT">Signed Formal Agreement</option>
                  <option value="BANK_GUARANTEE">Bank Guarantee / Security Instrument</option>
                  <option value="TECHNICAL_SPEC">Technical Specification / Datasheet</option>
                  <option value="DRAWING">Engineering Drawing / Site Plan</option>
                  <option value="BOQ_SCHEDULE">BOQ & Pricing Schedule</option>
                  <option value="LEGAL_ADDENDUM">Contractual Amendment / Addendum</option>
                </Select>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Document Title</label>
                <input
                  type="text"
                  value={newDocTitle}
                  onChange={(e) => setNewDocTitle(e.target.value)}
                  placeholder="e.g. Approved Hydro-Mechanical Scope Drawing"
                  className="w-full border rounded-lg p-2"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Description / Notes (Optional)</label>
                <textarea
                  value={newDocDescription}
                  onChange={(e) => setNewDocDescription(e.target.value)}
                  rows={2}
                  placeholder="Official references, notes, or version remarks"
                  className="w-full border rounded-lg p-2"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t">
                <button
                  type="button"
                  onClick={() => setAttachDocModalOpen(false)}
                  className="px-4 py-2 border rounded-lg text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingNewDoc || !newDocFile}
                  className="px-4 py-2 bg-[#0077b6] hover:bg-[#00669e] text-white font-bold rounded-lg cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                >
                  {savingNewDoc ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                  {savingNewDoc ? "Uploading..." : "Upload Document"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

