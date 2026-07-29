"use client";

import { useState } from "react";
import { useProjects } from "@/hooks/use-projects";
import { MessageSquare, Send, Paperclip, Loader2 } from "lucide-react";
import { format } from "date-fns";

export default function CommunicationsPage() {
  const { data: projects = [], isLoading, refetch } = useProjects();
  const [selectedProjectId, setSelectedProjectId] = useState<string>("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  if (isLoading) {
    return (
      <div className="min-h-[400px] flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-[#533afd] animate-spin" />
      </div>
    );
  }

  // Flatten communications across projects
  const allComms = projects.flatMap((proj) =>
    (proj.communications || []).map((c) => ({
      ...c,
      projectTitle: proj.title,
      projectCode: proj.code,
    }))
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const projId = selectedProjectId || projects[0]?.id;
    if (!projId) {
      alert("Please select a project to communicate under.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`/api/projects/${projId}/communications`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject,
          message,
        }),
      });

      if (res.ok) {
        setSubject("");
        setMessage("");
        alert("Communication logged to official project audit trail.");
        refetch();
      } else {
        const data = await res.json();
        alert(data.error || "Failed to log communication");
      }
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-light text-[#0d253d]">
            Formal Project <span className="font-semibold text-[#533afd]">Communication Log</span>
          </h1>
          <p className="text-xs text-[#64748d]">Internal audit trail of official correspondence between JKSPDC and contractors</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-1 bg-white border border-[#e3e8ee] rounded-xl p-6 shadow-xs space-y-4">
          <h2 className="text-xs font-semibold text-[#0d253d] flex items-center gap-2">
            <Send className="w-4 h-4 text-[#533afd]" /> Log Official Communication
          </h2>

          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-[#64748d] mb-1">Target Project</label>
              <select
                value={selectedProjectId}
                onChange={(e) => setSelectedProjectId(e.target.value)}
                className="w-full bg-[#f6f9fc] border border-[#e3e8ee] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
              >
                <option value="">-- Select Project --</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} - {p.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#64748d] mb-1">Subject / Ref Letter</label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. LOA Corrigendum #1 Clarification"
                className="w-full bg-[#f6f9fc] border border-[#e3e8ee] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#64748d] mb-1">Official Message</label>
              <textarea
                required
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Type official communication contents..."
                className="w-full bg-[#f6f9fc] border border-[#e3e8ee] rounded-lg px-3 py-2 text-xs text-[#0d253d]"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#533afd] text-white text-xs font-medium py-2.5 rounded-full hover:bg-[#4434d4] transition-all flex items-center justify-center gap-2"
            >
              {loading ? "Logging..." : "Log Official Letter"}
            </button>
          </form>
        </div>

        <div className="md:col-span-2 bg-white border border-[#e3e8ee] rounded-xl p-6 shadow-xs space-y-4">
          <h2 className="text-xs font-semibold text-[#0d253d] flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-[#533afd]" /> Official Audit Log ({allComms.length})
          </h2>

          {allComms.length === 0 ? (
            <div className="p-12 text-center text-xs text-[#64748d] bg-[#f6f9fc] rounded-lg">
              No official correspondence logged yet.
            </div>
          ) : (
            <div className="space-y-3">
              {allComms.map((c) => (
                <div key={c.id} className="p-4 border border-[#e3e8ee] rounded-xl bg-[#f6f9fc]/50 space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-[#0d253d]">{c.subject}</h3>
                    <span className="text-[10px] text-[#64748d] font-tabular">
                      {c.createdAt ? format(new Date(c.createdAt), "MMM dd, yyyy HH:mm") : "N/A"}
                    </span>
                  </div>
                  <p className="text-xs text-[#0d253d] font-light leading-relaxed">{c.message}</p>
                  <div className="pt-2 border-t border-[#e3e8ee] flex items-center justify-between text-[10px] text-[#64748d]">
                    <span>Project: {c.projectTitle} ({c.projectCode})</span>
                    <span>Sender: {c.sender?.name || "Official"} ({c.sender?.role || "JKSPDC"})</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
