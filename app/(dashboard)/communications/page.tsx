"use client";

import { useState } from "react";
import { useProjects } from "@/hooks/use-projects";
import { MessageSquare, Send, Paperclip, Loader2, MailCheck } from "lucide-react";
import { format } from "date-fns";
import { Select } from "@/components/ui/select";

export default function CommunicationsPage() {
  const { data: projects = [], isLoading, refetch } = useProjects();
  const [selectedProjectId, setSelectedProjectId] = useState<string>("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  if (isLoading) {
    return (
      <div className="min-h-[400px] flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-[#0077b6] animate-spin" />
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
    <div className="space-y-6">
      {/* Feature Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-[#0077b6] text-white flex items-center justify-center shadow-xs shrink-0">
            <MessageSquare className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Formal Project Communications
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Official correspondence and contractual audit log between JKSPDC and awarded contractors
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Form Column */}
        <div className="lg:col-span-1 bg-white border border-slate-200/80 rounded-2xl p-6 shadow-xs space-y-4">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Send className="w-4 h-4 text-[#0077b6]" /> Log Official Communication
          </h2>

          <form onSubmit={handleSubmit}>
            <fieldset disabled={loading} className="space-y-4 border-0 p-0 m-0 min-w-0">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Target Contract Package</label>
                <Select
                  value={selectedProjectId}
                  onChange={(e) => setSelectedProjectId(e.target.value)}
                  placeholder="-- Select Package --"
                  className="w-full"
                  triggerClassName="bg-[#f4f7fa] border border-slate-200/80 rounded-xl px-3.5 py-2.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0077b6]"
                >
                  <option value="">-- Select Contract Package --</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} - {p.title}
                    </option>
                  ))}
                </Select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Subject / Ref Letter Number</label>
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="e.g. LOA Corrigendum #1 Clarification"
                  className="w-full bg-[#f4f7fa] border border-slate-200/80 rounded-xl px-3.5 py-2.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0077b6]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Official Message Contents</label>
                <textarea
                  required
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Type official communication contents..."
                  className="w-full bg-[#f4f7fa] border border-slate-200/80 rounded-xl px-3.5 py-2.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0077b6]"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-[#0077b6] text-white text-xs font-semibold py-2.5 rounded-xl hover:bg-[#00669e] active:scale-[0.99] transition-all flex items-center justify-center gap-2 shadow-xs disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading && <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />}
                <span>{loading ? "Recording Notice..." : "Log Official Communication"}</span>
              </button>
            </fieldset>
          </form>
        </div>

        {/* History Column */}
        <div className="lg:col-span-2 bg-white border border-slate-200/80 rounded-2xl p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <MailCheck className="w-4 h-4 text-[#0077b6]" /> Official Correspondence Audit Trail ({allComms.length})
            </h2>
            <span className="text-xs text-slate-400">Timestamped Logs</span>
          </div>

          {allComms.length === 0 ? (
            <div className="p-12 text-center text-xs text-slate-400 bg-[#f4f7fa] rounded-xl border border-dashed border-slate-200">
              No official correspondence logged yet.
            </div>
          ) : (
            <div className="space-y-3">
              {allComms.map((c) => (
                <div key={c.id} className="p-4 border border-slate-200/80 rounded-xl bg-white hover:border-[#0077b6]/40 transition-all space-y-2 shadow-xs">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-slate-900">{c.subject}</h3>
                    <span className="text-[10px] text-slate-400 font-mono">
                      {c.createdAt ? format(new Date(c.createdAt), "MMM dd, yyyy HH:mm") : "N/A"}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 font-normal leading-relaxed">{c.message}</p>
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-500">
                    <span className="font-semibold text-slate-700">Package: {c.projectTitle} ({c.projectCode})</span>
                    <span>Sender: <strong className="text-slate-800">{c.sender?.name || "Official"}</strong> ({c.sender?.role || "JKSPDC"})</span>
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
