const fs = require('fs');
let content = fs.readFileSync('components/payments/finance-audit-modal.tsx', 'utf8');

// Replace function signature and body
const targetFunc = `  const handleAuditAction = async (targetStatus: "APPROVED_FOR_RELEASE" | "RELEASED" | "PENDING_DOCUMENTATION" | "REJECTED") => {
    setSubmittingAction(targetStatus);
    try {
      const res = await fetch(\`/api/projects/\${payment.projectId}/payments/\${payment.id}\`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: targetStatus,
          grossAmount: gross,
          gstRate,
          gstAmount: gstAmt,
          ldDeduction: customLd,
          retentionDeduction: retentionAmt,
          tdsDeduction: tdsAmt,
          gstTdsDeduction: gstTdsAmt,
          labourCessDeduction: labourCessAmt,
          advanceRecovery: advRecovery,
          netDisbursableAmount: netPayable,
          releasedAmount: targetStatus === "RELEASED" ? netPayable : 0,
          docsVerified: isAllDocsVerified,
          financeAudited: true,
          voucherNumber: voucherNumber.trim() || undefined,
          bankTxnRef: bankTxnRef.trim() || undefined,
          pendingReason: remarks.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Audit action failed");

      if (targetStatus === "RELEASED") {
        alert(\`✅ Payment Disbursement Complete! Net released: ₹\${netPayable.toLocaleString("en-IN")} under Voucher #\${voucherNumber}\`);
      } else if (targetStatus === "APPROVED_FOR_RELEASE") {
        alert(\`✅ Bill audited and Passed for Disbursement! Net payable: ₹\${netPayable.toLocaleString("en-IN")}\`);
      } else {
        alert(\`⚠️ Bill status updated to \${targetStatus}.\`);
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setSubmittingAction(null);
    }
  };`;

const newFunc = `  const handleAuditAction = async (targetStatus: "APPROVED_FOR_RELEASE" | "RELEASED" | "PENDING_DOCUMENTATION" | "REJECTED" | "FINANCE_SCRUTINIZE" | "RETURN_FOR_CORRECTION") => {
    setSubmittingAction(targetStatus);
    try {
      const isScrutiny = targetStatus === "FINANCE_SCRUTINIZE" || targetStatus === "APPROVED_FOR_RELEASE";
      const action = isScrutiny ? "FINANCE_SCRUTINIZE" : targetStatus === "RETURN_FOR_CORRECTION" || targetStatus === "PENDING_DOCUMENTATION" ? "RETURN_FOR_CORRECTION" : targetStatus === "REJECTED" ? "REJECT_BILL" : undefined;

      const res = await fetch(\`/api/projects/\${payment.projectId}/payments/\${payment.id}\`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          status: targetStatus,
          grossAmount: gross,
          gstRate,
          gstAmount: gstAmt,
          ldDeduction: customLd,
          retentionDeduction: retentionAmt,
          tdsDeduction: tdsAmt,
          gstTdsDeduction: gstTdsAmt,
          labourCessDeduction: labourCessAmt,
          advanceRecovery: advRecovery,
          netDisbursableAmount: netPayable,
          financeRemarks: remarks.trim() || undefined,
          releasedAmount: targetStatus === "RELEASED" ? netPayable : 0,
          docsVerified: isAllDocsVerified,
          financeAudited: true,
          voucherNumber: voucherNumber.trim() || undefined,
          bankTxnRef: bankTxnRef.trim() || undefined,
          pendingReason: remarks.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Audit action failed");

      if (targetStatus === "RELEASED") {
        alert(\`✅ Payment Disbursement Complete! Net released: ₹\${netPayable.toLocaleString("en-IN")} under Voucher #\${voucherNumber}\`);
      } else if (targetStatus === "FINANCE_SCRUTINIZE" || targetStatus === "APPROVED_FOR_RELEASE") {
        alert(\`✅ Bill scrutinized and recommended for approval! Net payable: ₹\${netPayable.toLocaleString("en-IN")}\`);
      } else {
        alert(\`⚠️ Bill status updated: \${targetStatus}.\`);
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setSubmittingAction(null);
    }
  };`;

content = content.replace(targetFunc, newFunc);
fs.writeFileSync('components/payments/finance-audit-modal.tsx', content, 'utf8');
console.log('Finance audit modal updated successfully');

