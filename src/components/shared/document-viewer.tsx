"use client";

import { CertificateDialog, ReceiptDialog } from "@/components/shared/documents";
import { useUi } from "@/store/ui-store";

/** Recibo y certificado, abribles desde cualquier pantalla con `useUi().openReceipt/openCertificate`. */
export function DocumentViewer() {
  const receiptPaymentId = useUi((s) => s.receiptPaymentId);
  const certificateCode = useUi((s) => s.certificateCode);
  const closeReceipt = useUi((s) => s.closeReceipt);
  const closeCertificate = useUi((s) => s.closeCertificate);
  return (
    <>
      <ReceiptDialog paymentId={receiptPaymentId} onOpenChange={(open) => (open ? null : closeReceipt())} />
      <CertificateDialog code={certificateCode} onOpenChange={(open) => (open ? null : closeCertificate())} />
    </>
  );
}
