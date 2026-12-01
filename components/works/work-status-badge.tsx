import React from "react";

interface StatusBadgeProps {
  status: string;
  size?: "sm" | "md";
}

export function WorkStatusBadge({ status, size = "md" }: StatusBadgeProps) {
  let badgeStyles = "bg-slate-100 text-slate-700 border-slate-300";
  let label = status.replace(/_/g, " ");

  switch (status) {
    case "DRAFT":
      badgeStyles = "bg-slate-50 text-slate-700 border-slate-300";
      break;
    case "PROPOSED":
      badgeStyles = "bg-sky-50 text-sky-800 border-sky-300";
      break;
    case "UNDER_REVIEW":
      badgeStyles = "bg-amber-50 text-amber-800 border-amber-300";
      break;
    case "APPROVED":
      badgeStyles = "bg-teal-50 text-teal-800 border-teal-300";
      break;
    case "ACTIVE":
      badgeStyles = "bg-emerald-50 text-emerald-800 border-emerald-300 font-bold";
      break;
    case "ON_HOLD":
      badgeStyles = "bg-orange-50 text-orange-800 border-orange-300";
      break;
    case "COMPLETED":
      badgeStyles = "bg-indigo-50 text-indigo-800 border-indigo-300 font-bold";
      break;
    case "CLOSED":
      badgeStyles = "bg-purple-50 text-purple-800 border-purple-300";
      break;
    case "CANCELLED":
      badgeStyles = "bg-rose-50 text-rose-800 border-rose-300";
      break;
    default:
      badgeStyles = "bg-slate-100 text-slate-700 border-slate-200";
  }

  const padding = size === "sm" ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-xs";

  return (
    <span
      className={`inline-flex items-center uppercase tracking-wider font-semibold rounded-full border shadow-2xs ${padding} ${badgeStyles}`}
    >
      <span className="w-1.5 h-1.5 rounded-full mr-1.5 bg-current opacity-70"></span>
      {label}
    </span>
  );
}

