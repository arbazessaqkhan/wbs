import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

export interface WorkDTO {
  id: string;
  workReference: string;
  officialReference?: string | null;
  title: string;
  description?: string | null;
  workType: string;
  status: string;
  priority?: string | null;
  owningUnitId: string;
  originatingUnitId?: string | null;
  createdById: string;
  plannedStartDate?: string | null;
  plannedEndDate?: string | null;
  actualStartDate?: string | null;
  actualEndDate?: string | null;
  adminApprovalRef?: string | null;
  adminApprovalDate?: string | null;
  adminApprovalRemarks?: string | null;
  techSanctionRef?: string | null;
  techSanctionDate?: string | null;
  techSanctionRemarks?: string | null;
  approvedEstimate?: number | null;
  createdAt: string;
  updatedAt: string;
  packageCount?: number;
  owningUnit?: {
    id: string;
    name: string;
    code: string;
    type: string;
    discipline?: string | null;
    description?: string | null;
  } | null;
  originatingUnit?: {
    id: string;
    name: string;
    code: string;
  } | null;
  createdBy?: {
    id: string;
    name: string;
    email: string;
    role?: string;
    designation?: string | null;
  } | null;
  assignments?: Array<{
    id: string;
    userId: string;
    assignmentRole: string;
    isPrimary: boolean;
    isActive: boolean;
    assignedAt: string;
    endedAt?: string | null;
    remarks?: string | null;
    user: {
      id: string;
      name: string;
      email: string;
      role: string;
      designation?: string | null;
      department?: string | null;
      phone?: string | null;
      employeeId?: string | null;
      postings?: Array<{
        id: string;
        isCurrent: boolean;
        designation?: string | null;
        orgUnit: { id: string; name: string; code: string; type?: string };
      }>;
    };
    assignedBy?: { id: string; name: string };
    endedBy?: { id: string; name: string };
  }>;
  locations?: Array<{
    id: string;
    name: string;
    description?: string | null;
    district?: string | null;
    coordinates?: string | null;
  }>;
  tenderLinks?: Array<{
    id: string;
    allocationRemarks?: string | null;
    linkedAt: string;
    tender: {
      id: string;
      tenderReference: string;
      title: string;
      status: string;
      publicationDate?: string | null;
      estimatedValue?: number | null;
      remarks?: string | null;
      _count?: { workLinks: number; projects: number };
    };
  }>;
  projects?: Array<{
    id: string;
    code: string;
    title: string;
    status: string;
    contractorName: string;
    contractValue: number;
    companyId?: string | null;
    company?: { id: string; name: string; code: string; email?: string } | null;
    assignedUsers?: Array<{ userId: string; role?: string; user?: any }>;
    consortiumCompanies?: Array<{ companyId: string; company?: any }>;
    agreementNumber?: string | null;
    agreementDate?: string | null;
    commencementDate?: string | null;
    loaDate?: string | null;
    averageProgressPercent?: number;
    openNcrsCount?: number;
    _count?: {
      phases: number;
      documents: number;
      payments: number;
      scopeItems?: number;
      bankGuarantees?: number;
      measurementBookEntries?: number;
      siteInspections?: number;
      technicalEquipmentRecords?: number;
    };
  }>;
  workExecutionSummary?: {
    totalPackages: number;
    overallAvgProgress: number;
    authoritativeProgressPercent?: number;
    weightingBasis?: string;
    calculationMethod?: string;
    arithmeticMeanReference?: number;
    auditDisclosure?: string;
    totalWorkPackagesValue?: number;
    packageBreakdown?: Array<{
      id: string;
      code: string;
      title: string;
      contractorName?: string | null;
      contractValue: number;
      averageProgressPercent: number;
      relativeWeightPercent: number;
      weightedContributionPercent: number;
      openNcrsCount: number;
      totalMbEntries?: number;
    }>;
    totalMbEntries: number;
    totalInspections: number;
    totalOpenNcrs: number;
    totalTechnicalRecords: number;
  };
  auditEvents?: Array<{
    id: string;
    eventType: string;
    actorUserId?: string | null;
    actorNameSnapshot: string;
    timestamp: string;
    previousStatus?: string | null;
    newStatus?: string | null;
    summary?: string | null;
    details?: string | null;
    reason?: string | null;
  }>;
}

export function useWorks(params?: {
  search?: string;
  status?: string;
  workType?: string;
  owningUnitId?: string;
  myAssigned?: boolean;
}) {
  const searchParams = new URLSearchParams();
  if (params?.search) searchParams.set("search", params.search);
  if (params?.status && params.status !== "ALL") searchParams.set("status", params.status);
  if (params?.workType && params.workType !== "ALL") searchParams.set("workType", params.workType);
  if (params?.owningUnitId && params.owningUnitId !== "ALL") searchParams.set("owningUnitId", params.owningUnitId);
  if (params?.myAssigned) searchParams.set("myAssigned", "true");

  const queryKey = ["works", searchParams.toString()];

  return useQuery<WorkDTO[]>({
    queryKey,
    queryFn: async () => {
      const res = await fetch(`/api/works?${searchParams.toString()}`);
      if (!res.ok) throw new Error("Failed to fetch works");
      return res.json();
    },
    staleTime: 60 * 1000,
    gcTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
}

export function useWorkDetail(workId: string) {
  return useQuery<WorkDTO>({
    queryKey: ["work", workId],
    queryFn: async () => {
      const res = await fetch(`/api/works/${workId}`);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Failed to fetch work detail");
      }
      return res.json();
    },
    enabled: Boolean(workId),
    staleTime: 60 * 1000,
    gcTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
}

export function useUnlinkedProjects(search?: string) {
  const qs = search ? `?search=${encodeURIComponent(search)}` : "";
  return useQuery<any[]>({
    queryKey: ["unlinked-projects", search],
    queryFn: async () => {
      const res = await fetch(`/api/works/unlinked-projects${qs}`);
      if (!res.ok) throw new Error("Failed to fetch unlinked projects");
      return res.json();
    },
    staleTime: 30 * 1000,
  });
}

