"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { X, Send, AtSign, MessageCircle, Clock, Loader2 } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

interface ChatMember {
  id: string;
  name: string;
  role: string;
}

interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderRole: string;
  content: string;
  taggedUserId: string | null;
  taggedName: string | null;
  createdAt: string;
}

interface ProjectChatPanelProps {
  projectId: string;
  currentUserId: string;
  currentUserName: string;
  currentUserRole: string;
  onClose: () => void;
  onUnreadChange?: (count: number) => void;
}

const ROLE_COLORS: Record<string, string> = {
  ADMIN: "#ea2261",
  NODAL_OFFICER: "#047857",
  CONTRACTOR: "#059669",
  SITE_ENGINEER: "#d97706",
  FINANCE_OFFICER: "#0284c7",
  MANAGEMENT: "#7c3aed",
};

const ROLE_LABELS: Record<string, string> = {
  ADMIN: "Admin",
  NODAL_OFFICER: "Nodal Officer",
  CONTRACTOR: "Contractor",
  SITE_ENGINEER: "Site Engineer",
  FINANCE_OFFICER: "Finance",
  MANAGEMENT: "Management",
};

function getInitials(name: string) {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

export function ProjectChatPanel({
  projectId,
  currentUserId,
  currentUserName,
  currentUserRole,
  onClose,
  onUnreadChange,
}: ProjectChatPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [members, setMembers] = useState<ChatMember[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [taggedUser, setTaggedUser] = useState<ChatMember | null>(null);
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [mentionStart, setMentionStart] = useState<number>(-1);
  const [sending, setSending] = useState(false);
  const [isVisible, setIsVisible] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const lastSeenId = useRef<string | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Slide-in animation on mount
  useEffect(() => {
    const t = setTimeout(() => setIsVisible(true), 10);
    return () => clearTimeout(t);
  }, []);

  // Fetch project members for @mention
  useEffect(() => {
    fetch(`/api/projects/${projectId}/chat/members`)
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) setMembers(data);
      })
      .catch(() => {});
  }, [projectId]);

  // Fetch messages + polling
  const fetchMessages = useCallback(async () => {
    try {
      const res = await fetch(`/api/projects/${projectId}/chat`);
      if (!res.ok) return;
      const data: ChatMessage[] = await res.json();
      setMessages((prev) => {
        if (prev.length !== data.length || (data.length > 0 && prev[prev.length - 1]?.id !== data[data.length - 1]?.id)) {
          // Count new unread from others
          if (lastSeenId.current) {
            const lastIdx = data.findIndex((m) => m.id === lastSeenId.current);
            const newCount = lastIdx >= 0 ? data.slice(lastIdx + 1).filter((m) => m.senderId !== currentUserId).length : 0;
            if (newCount > 0 && onUnreadChange) onUnreadChange(newCount);
          }
          if (data.length > 0) lastSeenId.current = data[data.length - 1].id;
          return data;
        }
        return prev;
      });
    } catch (_) {}
  }, [projectId, currentUserId, onUnreadChange]);

  useEffect(() => {
    fetchMessages();
    pollRef.current = setInterval(fetchMessages, 3000);
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [fetchMessages]);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Parse @mention from input
  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setInputValue(val);

    const cursor = e.target.selectionStart ?? val.length;
    const textBeforeCursor = val.slice(0, cursor);
    const atIdx = textBeforeCursor.lastIndexOf("@");

    if (atIdx >= 0 && (atIdx === 0 || textBeforeCursor[atIdx - 1] === " ")) {
      const query = textBeforeCursor.slice(atIdx + 1).toLowerCase();
      if (!query.includes(" ")) {
        setMentionQuery(query);
        setMentionStart(atIdx);
        return;
      }
    }
    setMentionQuery(null);
    setMentionStart(-1);
  };

  const filteredMembers = mentionQuery !== null
    ? members.filter(
        (m) =>
          m.id !== currentUserId &&
          m.name.toLowerCase().includes(mentionQuery)
      )
    : [];

  const selectMention = (member: ChatMember) => {
    const before = inputValue.slice(0, mentionStart);
    const after = inputValue.slice(mentionStart + 1 + (mentionQuery?.length ?? 0));
    setInputValue(`${before}@${member.name} ${after}`);
    setTaggedUser(member);
    setMentionQuery(null);
    setMentionStart(-1);
    inputRef.current?.focus();
  };

  const clearTag = () => {
    setTaggedUser(null);
    // Also remove the @name from the input
    if (taggedUser) {
      setInputValue((v) => v.replace(`@${taggedUser.name}`, "").trim());
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (mentionQuery !== null && filteredMembers.length > 0) {
        selectMention(filteredMembers[0]);
      } else {
        handleSend();
      }
    }
    if (e.key === "Escape") {
      setMentionQuery(null);
    }
  };

  const handleSend = async () => {
    const trimmed = inputValue.trim();
    if (!trimmed || sending) return;

    setSending(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: trimmed,
          taggedUserId: taggedUser?.id || null,
          taggedName: taggedUser?.name || null,
        }),
      });
      if (res.ok) {
        setInputValue("");
        setTaggedUser(null);
        await fetchMessages();
      }
    } catch (_) {}
    finally {
      setSending(false);
    }
  };

  const isMyMessage = (msg: ChatMessage) => msg.senderId === currentUserId;
  const isPrivate = (msg: ChatMessage) => !!msg.taggedUserId;

  return (
    <div
      className="fixed inset-0 z-50 pointer-events-none"
      aria-label="Project Chat"
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/20 pointer-events-auto transition-opacity duration-300"
        style={{ opacity: isVisible ? 1 : 0 }}
        onClick={onClose}
      />

      {/* Panel */}
      <div
        className="absolute right-0 top-0 h-full w-[380px] max-w-full flex flex-col shadow-2xl pointer-events-auto transition-transform duration-300 ease-out"
        style={{ transform: isVisible ? "translateX(0)" : "translateX(100%)" }}
      >
        {/* Header */}
        <div className="bg-[#06281e] text-white px-4 py-3 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="relative">
              <MessageCircle className="w-5 h-5 text-[#047857]" />
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-400 border border-[#06281e]" />
            </div>
            <div>
              <p className="text-sm font-semibold leading-none">Project Chat</p>
              <p className="text-[10px] text-[#a8c3de] mt-0.5">{members.length} members · Live</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded-full hover:bg-white/10 flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Members strip */}
        <div className="bg-[#0e3b2d] px-4 py-2 flex items-center gap-2 overflow-x-auto shrink-0 scrollbar-none">
          {members.slice(0, 8).map((m) => (
            <div key={m.id} className="flex items-center gap-1.5 shrink-0">
              <div
                className="w-6 h-6 rounded-full flex items-center justify-center text-[9px] font-bold text-white border border-white/20"
                style={{ backgroundColor: ROLE_COLORS[m.role] || "#64748d" }}
                title={`${m.name} (${ROLE_LABELS[m.role] || m.role})`}
              >
                {getInitials(m.name)}
              </div>
            </div>
          ))}
          {members.length === 0 && (
            <span className="text-[10px] text-[#a8c3de] italic">No members assigned yet</span>
          )}
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto bg-[#f6f9fc] px-3 py-4 space-y-3">
          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full gap-3 text-center">
              <MessageCircle className="w-10 h-10 text-[#e3e8ee]" />
              <p className="text-xs text-[#64748d]">No messages yet. Start the conversation!</p>
            </div>
          ) : (
            messages.map((msg) => {
              const mine = isMyMessage(msg);
              const priv = isPrivate(msg);
              const roleColor = ROLE_COLORS[msg.senderRole] || "#64748d";

              return (
                <div
                  key={msg.id}
                  className={`flex gap-2 ${mine ? "flex-row-reverse" : "flex-row"}`}
                >
                  {/* Avatar */}
                  {!mine && (
                    <div
                      className="w-7 h-7 rounded-full flex items-center justify-center text-[9px] font-bold text-white shrink-0 mt-auto mb-0.5 border-2 border-white shadow-sm"
                      style={{ backgroundColor: roleColor }}
                      title={msg.senderName}
                    >
                      {getInitials(msg.senderName)}
                    </div>
                  )}

                  <div className={`max-w-[78%] flex flex-col gap-1 ${mine ? "items-end" : "items-start"}`}>
                    {/* Sender name (for others) */}
                    {!mine && (
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-semibold" style={{ color: roleColor }}>
                          {msg.senderName}
                        </span>
                        <span className="text-[9px] text-[#a8c3de]">
                          {ROLE_LABELS[msg.senderRole] || msg.senderRole}
                        </span>
                      </div>
                    )}

                    {/* Private tag badge */}
                    {priv && (
                      <div className={`flex items-center gap-1 ${mine ? "flex-row-reverse" : ""}`}>
                        <span className="text-[9px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 px-1.5 py-0.5 rounded-full flex items-center gap-1">
                          <AtSign className="w-2.5 h-2.5" />
                          {mine ? `To: ${msg.taggedName}` : `Private · ${msg.senderName}`}
                        </span>
                      </div>
                    )}

                    {/* Bubble */}
                    <div
                      className={`px-3 py-2 rounded-2xl text-xs leading-relaxed shadow-xs ${
                        mine
                          ? priv
                            ? "bg-amber-500 text-white rounded-br-sm"
                            : "bg-[#047857] text-white rounded-br-sm"
                          : priv
                          ? "bg-amber-50 text-amber-900 border border-amber-200 rounded-bl-sm"
                          : "bg-white text-[#0d253d] border border-[#e3e8ee] rounded-bl-sm"
                      }`}
                    >
                      {msg.content}
                    </div>

                    {/* Timestamp */}
                    <div className="flex items-center gap-1 text-[9px] text-[#a8c3de]">
                      <Clock className="w-2.5 h-2.5" />
                      {formatDistanceToNow(new Date(msg.createdAt), { addSuffix: true })}
                    </div>
                  </div>
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Tagged user pill */}
        {taggedUser && (
          <div className="bg-amber-50 border-t border-amber-200 px-4 py-2 flex items-center gap-2">
            <AtSign className="w-3 h-3 text-amber-600" />
            <span className="text-xs text-amber-700 font-medium">
              Sending privately to <strong>{taggedUser.name}</strong>
            </span>
            <button
              onClick={clearTag}
              className="ml-auto text-amber-500 hover:text-amber-700 text-xs font-semibold"
            >
              ✕ Remove
            </button>
          </div>
        )}

        {/* @mention autocomplete */}
        {mentionQuery !== null && filteredMembers.length > 0 && (
          <div className="bg-white border-t border-[#e3e8ee] px-2 py-1.5 flex flex-col gap-0.5 max-h-32 overflow-y-auto shadow-sm">
            <p className="text-[9px] text-[#64748d] uppercase font-bold px-2 mb-1">Mention a member</p>
            {filteredMembers.map((m) => (
              <button
                key={m.id}
                onMouseDown={(e) => { e.preventDefault(); selectMention(m); }}
                className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-[#f6f9fc] text-left w-full transition-colors"
              >
                <div
                  className="w-5 h-5 rounded-full flex items-center justify-center text-[8px] font-bold text-white shrink-0"
                  style={{ backgroundColor: ROLE_COLORS[m.role] || "#64748d" }}
                >
                  {getInitials(m.name)}
                </div>
                <div>
                  <p className="text-xs font-medium text-[#0d253d] leading-none">{m.name}</p>
                  <p className="text-[9px] text-[#64748d]">{ROLE_LABELS[m.role] || m.role}</p>
                </div>
              </button>
            ))}
          </div>
        )}

        {/* Input bar */}
        <div className="bg-white border-t border-[#e3e8ee] px-3 py-2.5 flex items-end gap-2 shrink-0">
          <div className="flex-1 bg-[#f6f9fc] border border-[#e3e8ee] rounded-2xl px-3 py-2 flex items-end gap-2 transition-shadow focus-within:border-[#047857] focus-within:shadow-[0_0_0_3px_rgba(83,58,253,0.08)]">
            <textarea
              ref={inputRef}
              rows={1}
              disabled={sending}
              value={inputValue}
              onChange={handleInputChange}
              onKeyDown={handleKeyDown}
              placeholder={taggedUser ? `Private message to @${taggedUser.name}...` : "Type a message… use @ to mention someone"}
              className="flex-1 bg-transparent text-xs text-[#0d253d] placeholder:text-[#a8c3de] resize-none outline-none leading-relaxed max-h-24 overflow-y-auto disabled:opacity-60 disabled:cursor-not-allowed"
              style={{ scrollbarWidth: "none" }}
            />
            <button
              onClick={() => {
                if (mentionQuery !== null) return;
                // nothing to do here, handled by icon btn
              }}
              disabled={sending}
              className="text-[#a8c3de] hover:text-[#047857] transition-colors shrink-0 mb-0.5 disabled:opacity-50 disabled:cursor-not-allowed"
              title="Type @ to mention"
              type="button"
            >
              <AtSign className="w-4 h-4" />
            </button>
          </div>

          <button
            onClick={handleSend}
            disabled={!inputValue.trim() || sending}
            className="w-9 h-9 rounded-full bg-[#047857] hover:bg-[#065f46] disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center transition-all shrink-0 shadow-md active:scale-95"
          >
            {sending ? (
              <Loader2 className="w-4 h-4 text-white animate-spin" />
            ) : (
              <Send className="w-4 h-4 text-white" />
            )}
          </button>
        </div>

        {/* Hint */}
        <div className="bg-white px-4 pb-2 text-[9px] text-[#a8c3de] text-center">
          Press <kbd className="bg-[#f6f9fc] border border-[#e3e8ee] px-1 rounded text-[9px]">Enter</kbd> to send · <kbd className="bg-[#f6f9fc] border border-[#e3e8ee] px-1 rounded text-[9px]">Shift+Enter</kbd> for newline
        </div>
      </div>
    </div>
  );
}
