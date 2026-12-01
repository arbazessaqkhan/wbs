import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

export interface TenderDTO {
  id: string;
  tenderReference: string;
  title: string;
  description?: string | null;
  status: string;
  stage?: string | null;
  nitNumber?: string | null;
  nitDate?: string | null;
  procurementCategory?: string | null;
  procurementMethod?: string | null;
  currency: string;
  estimatedValue?: number | null;
  publicationDate?: string | null;
  bidSubmissionStartDate?: string | null;
  bidSubmissionEndDate?: string | null;
  bidOpeningDate?: string | null;
  preBidMeetingDate?: string | null;
  preBidMeetingVenue?: string | null;
  techBidOpeningDate?: string | null;
  finBidOpeningDate?: string | null;
  evalCompletedDate?: string | null;
  awardedDate?: string | null;
  winningBidderName?: string | null;
  awardedValue?: number | null;
  remarks?: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy?: {
    id: string;
    name: string;
    designation?: string | null;
  } | null;
  _count?: {
    workLinks: number;
    projects: number;
    corrigenda: number;
    bidders: number;
    documents: number;
  };
  workLinks?: Array<{
    id: string;
    workId: string;
    allocationRemarks?: string | null;
    linkedAt: string;
    work: {
      id: string;
      workReference: string;
      title: string;
      status: string;
      workType: string;
      approvedEstimate?: number | null;
      owningUnit?: { id: string; name: string; code: string } | null;
    };
  }>;
  projects?: Array<{
    id: string;
    code: string;
    title: string;
    contractValue?: number | null;
    status: string;
    workType?: string | null;
    company?: { id: string; name: string; code: string } | null;
  }>;
  corrigenda?: Array<{
    id: string;
    corrigendumNumber: number;
    issueDate: string;
    subject: string;
    details?: string | null;
    revisedSubmissionDate?: string | null;
    revisedOpeningDate?: string | null;
    documentUrl?: string | null;
    issuedBy?: { id: string; name: string } | null;
  }>;
  clarifications?: Array<{
    id: string;
    queryNumber: number;
    queryText: string;
    raisedBy: string;
    sourceChannel: string;
    receivedDate?: string | null;
    response?: string | null;
    clarificationDate?: string | null;
    answeredBy?: { id: string; name: string } | null;
  }>;
  bidders?: Array<{
    id: string;
    bidderName: string;
    leadPartner?: string | null;
    consortiumDetails?: string | null;
    submissionDate?: string | null;
    isTechnicalResponsive?: boolean | null;
    technicalScore?: number | null;
    technicalEvaluationRemarks?: string | null;
    financialBidAmount?: number | null;
    evaluatedRank?: string | null;
    financialEvaluationRemarks?: string | null;
    awardStatus: string;
  }>;
  committeeProceedings?: Array<{
    id: string;
    meetingType: string;
    meetingDate: string;
    proceedingsSummary: string;
    recommendations?: string | null;
    approverDesignation?: string | null;
    isApproved: boolean;
    approvedAt?: string | null;
    approvedBy?: { id: string; name: string; designation?: string | null } | null;
    recordedBy?: { id: string; name: string } | null;
    documentUrl?: string | null;
  }>;
  documents?: Array<{
    id: string;
    title: string;
    category: string;
    fileUrl: string;
    fileSize?: number | null;
    documentDate?: string | null;
    receivedDate?: string | null;
    submittingParty?: string | null;
    sourceChannel?: string | null;
    isConfidential: boolean;
    createdAt: string;
    uploadedBy: { id: string; name: string };
    verifiedBy?: { id: string; name: string } | null;
  }>;
  auditEvents?: Array<{
    id: string;
    eventType: string;
    actorNameSnapshot: string;
    summary?: string | null;
    details?: string | null;
    timestamp: string;
  }>;
}

export function useTenders(filters?: { search?: string; stage?: string; category?: string }) {
  return useQuery({
    queryKey: ["tenders", filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.search) params.set("search", filters.search);
      if (filters?.stage && filters.stage !== "ALL") params.set("stage", filters.stage);
      if (filters?.category && filters.category !== "ALL") params.set("category", filters.category);

      const res = await fetch(`/api/tenders?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to load tenders");
      return (await res.json()) as TenderDTO[];
    },
  });
}

export function useTender(tenderId: string) {
  return useQuery({
    queryKey: ["tender", tenderId],
    queryFn: async () => {
      const res = await fetch(`/api/tenders/${tenderId}`);
      if (!res.ok) throw new Error("Failed to load tender details");
      return (await res.json()) as TenderDTO;
    },
    enabled: Boolean(tenderId),
  });
}

export function useCreateTender() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: any) => {
      const res = await fetch("/api/tenders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to create tender");
      }
      return (await res.json()) as TenderDTO;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tenders"] });
    },
  });
}

export function useUpdateTender(tenderId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: any) => {
      const res = await fetch(`/api/tenders/${tenderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to update tender");
      }
      return (await res.json()) as TenderDTO;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tender", tenderId] });
      queryClient.invalidateQueries({ queryKey: ["tenders"] });
    },
  });
}

