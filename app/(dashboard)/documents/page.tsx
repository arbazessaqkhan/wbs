"use client";

import { useState, useEffect } from "react";
import { useProjects } from "@/hooks/use-projects";
import { DocumentVersionTable } from "@/components/documents/document-version-table";
import { DocumentUploadModal } from "@/components/documents/document-upload-modal";
import { FileText, Loader2, UploadCloud } from "lucide-react";

import { useSession } from "@/lib/auth-client";

export default function DocumentsPage() {
  const { data: projects = [], isLoading, refetch } = useProjects();
  const [showUploadModal, setShowUploadModal] = useState<boolean>(false);
  const [userRole, setUserRole] = useState("NODAL_OFFICER");
  const [userId, setUserId] = useState<string | undefined>(undefined);
  const { data: session } = useSession();

  useEffect(() => {
    const cookies = document.cookie.split(";").reduce((acc: any, cookie) => {
      const [key, val] = cookie.trim().split("=");
      if (key && val) acc[key] = decodeURIComponent(val);
      return acc;
    }, {});
    
    const activeRole = cookies.demo_role || (session?.user as any)?.role || "NODAL_OFFICER";
    const activeUserId = cookies.demo_user_id || (cookies.demo_role ? `demo-${cookies.demo_role}` : session?.user?.id);

    setUserRole(activeRole);
    setUserId(activeUserId);
  }, [session]);

  if (isLoading) {
    return (
      <div className="min-h-[400px] flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-emerald-700 animate-spin" />
      </div>
    );
  }

  // Upload option available to any user with project assignments, contractors, engineers, and administrators
  const canUpload = userRole !== "VIEWER" && projects.length > 0;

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
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white border border-[#e3e8ee] rounded-2xl p-6 shadow-xs">
        <div>
          <h1 className="text-xl font-light text-[#0d253d]">
            Official Correspondence & <span className="font-semibold text-emerald-700">Document Portal</span>
          </h1>
          <p className="text-xs text-[#64748d]">
            Official contractual correspondence, site directives, technical submittals, drawings, and enclosures exchanged between JKSPDC and Contractors
          </p>
        </div>

        {canUpload && (
          <button
            onClick={() => setShowUploadModal(true)}
            className="bg-emerald-700 text-white hover:bg-emerald-800 text-xs font-semibold px-6 py-3 rounded-full transition-all shadow-sm flex items-center gap-2 shrink-0"
          >
            <UploadCloud className="w-4 h-4" />
            Upload Document Batch to Cloud
          </button>
        )}
      </div>

      {/* Modal Popup */}
      {canUpload && (
        <DocumentUploadModal
          isOpen={showUploadModal}
          onClose={() => setShowUploadModal(false)}
          userRole={userRole}
          onSuccess={() => refetch()}
        />
      )}

      {/* All Uploaded Documents Table */}
      <DocumentVersionTable documents={allDocuments} userRole={userRole} userId={userId} onRefresh={() => refetch()} />
    </div>
  );
}
