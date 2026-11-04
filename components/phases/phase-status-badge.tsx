export function PhaseStatusBadge({ status }: { status: string }) {
  const getBadgeStyle = (st: string) => {
    switch (st) {
      case "APPROVED":
      case "COMPLETED":
        return "bg-emerald-50 text-emerald-700 border-emerald-200";
      case "IN_PROGRESS":
      case "STARTED":
        return "bg-blue-50 text-blue-700 border-blue-200";
      case "SUBMITTED":
      case "UNDER_REVIEW":
        return "bg-amber-50 text-amber-700 border-amber-200";
      case "DELAYED":
      case "LD_APPLICABLE":
        return "bg-amber-50 text-amber-800 border-amber-300 font-bold";
      case "REJECTED":
        return "bg-rose-50 text-rose-700 border-rose-200";
      case "EXTENDED":
        return "bg-emerald-50 text-emerald-800 border-emerald-300 font-semibold";
      default:
        return "bg-slate-50 text-slate-600 border-slate-200";
    }
  };

  const formatStatusText = (st: string) => {
    if (st === "LD_APPLICABLE") return "BEHIND SCHEDULE";
    return (st || "PENDING").replace(/_/g, " ");
  };

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${getBadgeStyle(
        status || "PENDING"
      )}`}
    >
      {formatStatusText(status)}
    </span>
  );
}
