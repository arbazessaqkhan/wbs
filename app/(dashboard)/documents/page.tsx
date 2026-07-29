"use client";

import { useProjects } from "@/hooks/use-projects";
import { DocumentVersionTable } from "@/components/documents/document-version-table";
import { FileText, Loader2 } from "lucide-react";

export default function DocumentsPage() {
  const { data: projects = [], isLoading } = useProjects();

  if (isLoading) {
    return (
      <div className="min-h-[400px] flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-[#533afd] animate-spin" />
      </div>
    );
  }

  // Flatten documents across all projects
  const allDocuments = projects.flatMap((proj) =>
    (proj.documents || []).map((d) => ({
      ...d,
      projectTitle: proj.title,
      projectCode: proj.code,
    }))
  );

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-light text-[#0d253d]">
            Project Documents & <span className="font-semibold text-[#533afd]">Version Control Vault</span>
          </h1>
          <p className="text-xs text-[#64748d]">All submitted tender documents, corrigendums, WBS schedules, designs, and inspection reports</p>
        </div>
      </div>

      <DocumentVersionTable documents={allDocuments} />
    </div>
  );
}
