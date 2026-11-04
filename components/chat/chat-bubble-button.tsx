"use client";

import { MessageCircle } from "lucide-react";
import { useEffect, useState } from "react";

interface ChatBubbleButtonProps {
  onClick: () => void;
  unreadCount: number;
  isOpen: boolean;
}

export function ChatBubbleButton({ onClick, unreadCount, isOpen }: ChatBubbleButtonProps) {
  const [pulse, setPulse] = useState(false);

  // Pulse animation when new unread messages arrive
  useEffect(() => {
    if (unreadCount > 0) {
      setPulse(true);
      const t = setTimeout(() => setPulse(false), 2000);
      return () => clearTimeout(t);
    }
  }, [unreadCount]);

  return (
    <div className="fixed bottom-6 right-6 z-40 flex flex-col items-center gap-1.5">
      {/* Tooltip */}
      {!isOpen && (
        <div className="bg-[#06281e] text-white text-[10px] font-medium px-2.5 py-1 rounded-full shadow-lg opacity-0 group-hover:opacity-100 whitespace-nowrap pointer-events-none select-none animate-fade-in">
          Project Chat
        </div>
      )}

      {/* Pulse ring when new messages */}
      {pulse && (
        <span className="absolute inset-0 rounded-full animate-ping bg-[#047857]/40 pointer-events-none" />
      )}

      <button
        onClick={onClick}
        title={isOpen ? "Close Chat" : "Open Project Chat"}
        className={`relative w-14 h-14 rounded-full shadow-xl flex items-center justify-center transition-all duration-300 active:scale-90 group ${
          isOpen
            ? "bg-[#06281e] text-white"
            : "bg-[#047857] hover:bg-[#065f46] text-white hover:scale-110"
        }`}
        style={{
          boxShadow: isOpen
            ? "0 4px 20px rgba(28,30,84,0.5)"
            : "0 4px 20px rgba(83,58,253,0.5)",
        }}
      >
        <MessageCircle
          className="w-6 h-6 transition-transform duration-300"
          style={{ transform: isOpen ? "scale(0.85)" : "scale(1)" }}
        />

        {/* Unread badge */}
        {unreadCount > 0 && !isOpen && (
          <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-[#ea2261] text-white text-[9px] font-bold flex items-center justify-center border-2 border-white shadow-sm">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {/* Label */}
      {!isOpen && (
        <span className="text-[9px] text-[#64748d] font-medium">Chat</span>
      )}
    </div>
  );
}
