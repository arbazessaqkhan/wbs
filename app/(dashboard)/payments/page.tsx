"use client";

import { useProjects } from "@/hooks/use-projects";
import { PaymentEligibilityCard } from "@/components/payments/payment-eligibility-card";
import { IndianRupee, Loader2 } from "lucide-react";

export default function PaymentsPage() {
  const { data: projects = [], isLoading, refetch } = useProjects();

  if (isLoading) {
    return (
      <div className="min-h-[400px] flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-[#533afd] animate-spin" />
      </div>
    );
  }

  // Flatten payments across all projects
  const allPayments = projects.flatMap((proj) =>
    (proj.payments || []).map((p) => ({
      ...p,
      projectTitle: proj.title,
      projectCode: proj.code,
    }))
  );

  const handleRelease = async (paymentId: string) => {
    const proj = projects.find((p) => p.payments?.some((pay) => pay.id === paymentId));
    if (!proj) return;

    try {
      const res = await fetch(`/api/projects/${proj.id}/payments/${paymentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "RELEASED",
          releasedAmount: proj.payments?.find((p) => p.id === paymentId)?.amount || 0,
        }),
      });

      if (res.ok) {
        alert("Payment successfully released!");
        refetch();
      } else {
        const data = await res.json();
        alert(data.error || "Failed to release payment");
      }
    } catch (err: any) {
      alert("Error releasing payment: " + err.message);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-light text-[#0d253d]">
            Payments & <span className="font-semibold text-[#533afd]">Financial Release Engine</span>
          </h1>
          <p className="text-xs text-[#64748d]">Milestone-linked payment eligibility gating and disbursement records across all projects</p>
        </div>
      </div>

      <div className="bg-white border border-[#e3e8ee] rounded-xl p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#0d253d] flex items-center gap-2">
            <IndianRupee className="w-4 h-4 text-[#533afd]" /> Milestone Payment Records ({allPayments.length})
          </h2>
        </div>

        {allPayments.length === 0 ? (
          <div className="p-12 text-center text-xs text-[#64748d] bg-[#f6f9fc] rounded-lg">
            No payment milestones registered across active projects.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {allPayments.map((payment) => (
              <div key={payment.id} className="space-y-2">
                <div className="text-xs font-semibold text-[#0d253d]">
                  Project: {payment.projectTitle} ({payment.projectCode})
                </div>
                <PaymentEligibilityCard
                  payment={payment}
                  canRelease={true}
                  onRelease={handleRelease}
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
