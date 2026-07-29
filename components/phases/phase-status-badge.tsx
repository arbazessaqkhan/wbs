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
      case "REJECTED":
        return "bg-rose-50 text-rose-700 border-rose-200";
      case "EXTENDED":
        return "bg-purple-50 text-purple-700 border-purple-200";
      default:
        return "bg-slate-50 text-slate-600 border-slate-200";
    }
  };

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${getBadgeStyle(
        status || "PENDING"
      )}`}
    >
      {(status || "PENDING").replace("_", " ")}
    </span>
  );
}
