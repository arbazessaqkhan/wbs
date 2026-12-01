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
    if (session?.user) {
      setUserRole((session.user as any).role || "NODAL_OFFICER");
      setUserId(session.user.id);
    }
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
    <div className="space-y-6 font-sans pb-28">
      {/* Header Banner matching Image 1 */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#0077b6] text-white flex items-center justify-center shadow-md shadow-blue-500/20 shrink-0">
            <FileText className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Official Documents & Correspondence</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Official contractual correspondence, site directives, technical submittals, drawings, and enclosures exchanged between JKSPDC and Contractors
            </p>
          </div>
        </div>

        {canUpload && (
          <button
            onClick={() => setShowUploadModal(true)}
            className="bg-[#0077b6] hover:bg-[#00669e] text-white text-xs font-semibold px-4 py-2.5 rounded-xl transition-all shadow-sm shadow-blue-500/20 flex items-center gap-2 shrink-0 cursor-pointer active:translate-y-px"
          >
            <UploadCloud className="w-4 h-4" />
            <span>Upload Document to Cloud</span>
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
