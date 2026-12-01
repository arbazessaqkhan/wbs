export default function DashboardLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-6 w-56 bg-sky-100/70 rounded-lg" />
          <div className="h-3.5 w-80 bg-slate-200/70 rounded-md" />
        </div>
        <div className="h-9 w-32 bg-[#0077b6]/20 rounded-xl" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="h-28 bg-white border border-slate-200/80 rounded-2xl p-4 space-y-3">
          <div className="h-3 w-24 bg-slate-200 rounded" />
          <div className="h-6 w-36 bg-slate-300 rounded" />
        </div>
        <div className="h-28 bg-white border border-slate-200/80 rounded-2xl p-4 space-y-3">
          <div className="h-3 w-24 bg-slate-200 rounded" />
          <div className="h-6 w-36 bg-slate-300 rounded" />
        </div>
        <div className="h-28 bg-white border border-slate-200/80 rounded-2xl p-4 space-y-3">
          <div className="h-3 w-24 bg-slate-200 rounded" />
          <div className="h-6 w-36 bg-slate-300 rounded" />
        </div>
        <div className="h-28 bg-white border border-slate-200/80 rounded-2xl p-4 space-y-3">
          <div className="h-3 w-24 bg-slate-200 rounded" />
          <div className="h-6 w-36 bg-slate-300 rounded" />
        </div>
      </div>

      <div className="bg-white border border-slate-200/80 rounded-2xl p-6 space-y-4">
        <div className="h-4 w-44 bg-slate-200 rounded" />
        <div className="h-72 w-full bg-slate-100/60 rounded-xl" />
      </div>
    </div>
  );
}
