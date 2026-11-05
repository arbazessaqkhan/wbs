"use client";

import { useState, useEffect } from "react";
import { useSession } from "@/lib/auth-client";
import { useProjects } from "@/hooks/use-projects";
import { Role } from "@prisma/client";

import { NodalOfficerDashboard } from "@/components/dashboard/nodal-officer-dashboard";
import { ContractorDashboard } from "@/components/dashboard/contractor-dashboard";
import { FinanceDashboard } from "@/components/dashboard/finance-dashboard";
import { SiteEngineerDashboard } from "@/components/dashboard/site-engineer-dashboard";
import { ManagementDashboard } from "@/components/dashboard/management-dashboard";
import { Loader2 } from "lucide-react";

export default function DashboardPage() {
  const { data: session, isPending: isAuthLoading } = useSession();
  const { data: projects = [], isLoading: isProjectsLoading } = useProjects();
  const [role, setRole] = useState<string>("CONTRACTOR");

  useEffect(() => {
    if (session?.user) {
      setRole((session.user as any).role || "NODAL_OFFICER");
    }
  }, [session]);

  if (isAuthLoading || isProjectsLoading) {
    return (
      <div className="min-h-[400px] flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-emerald-700 animate-spin" />
      </div>
    );
  }

  switch (role) {
    case Role.NODAL_OFFICER:
    case Role.ADMIN:
      return <NodalOfficerDashboard projects={projects} />;

    case Role.CONTRACTOR:
      return <ContractorDashboard projects={projects} />;

    case Role.FINANCE_OFFICER:
      return <FinanceDashboard projects={projects} />;

    case Role.SITE_ENGINEER:
      return <SiteEngineerDashboard projects={projects} />;

    case Role.MANAGEMENT:
      return <ManagementDashboard projects={projects} />;

    default:
      return <NodalOfficerDashboard projects={projects} />;
  }
}
