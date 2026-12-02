"use client";

import { ArrowLeft, Ban, Check, FileText, HandCoins, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import { PendingLoans } from "@/components/admin/pending-loans";
import { EmptyState, ProgressBar, SectionTitle, WhatsAppButton } from "@/components/shared/bits";
import { CommissionCard } from "@/components/shared/commission-card";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { METHOD_LABEL } from "@/components/shared/documents";
import { InstallmentsBar, InstallmentTable } from "@/components/shared/installment-table";
import { Money } from "@/components/shared/money";
import { OperationStatusPill, Pill } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { FREQUENCY_PLURAL, installmentLabel } from "@/lib/business-rules";
import { formatDni } from "@/lib/codes";
import { formatDateTime } from "@/lib/dates";
import { handleResult } from "@/lib/feedback";
import { formatMoney } from "@/lib/money";
import { reminderMessage, whatsappUrl } from "@/lib/whatsapp";
import { demoActions, useDemoData, useToday } from "@/store/demo-store";
import { commissionRows, fullName, operationRow, paymentsOf, type PaymentWithAllocations } from "@/store/selectors";
import { useUi } from "@/store/ui-store";

export default function OperationDetailPage() {
  const params = useParams<{ id: string }>();
  const data = useDemoData();
  const today = useToday();
  const openPayment = useUi((s) => s.openPayment);
  const openCertificate = useUi((s) => s.openCertificate);
  const operation = data.operations.find((o) => o.id === params.id);
  const row = useMemo(() => (operation ? operationRow(data, operation, today) : null), [data, operation, today]);
  const payments = useMemo(() => (operation ? paymentsOf(data, operation.id) : []), [data, operation]);
  const commission = useMemo(
    () => (operation ? commissionRows(data).find((r) => r.commission.operationId === operation.id) : undefined),
    [data, operation],
  );

  if (!operation || !row) {
    return <EmptyState title="No encontramos esta operación" action={<Link href="/admin/operaciones">Volver</Link>} />;
  }

  const { customer, seller, summary, installments } = row;
  const product = operation.productId ? data.products.find((p) => p.id === operation.productId) : undefined;
  const certificates = data.certificates.filter((c) => c.operationId === operation.id);
  const validCertificate = certificates.find((c) => c.status === "valid");
  const profit =
    operation.type === "loan"
      ? operation.totalCents - operation.principalCents
      : product && product.currency === operation.currency
        ? operation.totalCents - product.costCents
        : null;
  const next = summary.nextInstallment;

  return (
    <div className="grid gap-6">
      <Link href="/admin/operaciones" className="inline-flex h-10 w-fit items-center gap-2 text-[15px] font-medium text-fg-muted hover:text-ink">
        <ArrowLeft className="size-4" /> Operaciones
      </Link>

      <header className="grid gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="num text-sm font-medium text-fg-subtle">{operation.code}</span>
          <OperationStatusPill status={operation.status} />
          <Pill tone="neutral" dot={false}>
            {operation.type === "sale" ? "Venta financiada" : "Préstamo en efectivo"}
          </Pill>
        </div>
        <h1 className="font-display text-2xl font-semibold text-ink lg:text-[28px]">{operation.itemName}</h1>
        <p className="text-[15px] text-fg-muted">
          <Link href={`/admin/clientes/${operation.customerId}`} className="font-medium text-ink underline decoration-line underline-offset-4">
            {fullName(customer)}
          </Link>{" "}
          · DNI <span className="num">{customer ? formatDni(customer.dni) : "—"}</span>
          {seller ? ` · Vendió ${seller.firstName}` : " · Sin vendedor"}
          {operation.itemIdentifier ? (
            <>
              {" "}
              · {operation.itemIdentifierLabel} <span className="num">{operation.itemIdentifier}</span>
            </>
          ) : null}
        </p>
        <div className="flex flex-wrap gap-2">
          {operation.status === "active" ? (
            <Button size="lg" onClick={() => openPayment(operation.id)}>
              <HandCoins /> Cobrar
            </Button>
          ) : null}
          {operation.status === "active" && next && customer ? (
            <WhatsAppButton
              size="lg"
              url={whatsappUrl(
                customer.phone,
                reminderMessage({
                  brand: data.brand,
                  customerFirstName: customer.firstName,
                  itemName: operation.itemName,
                  installmentNumber: next.number,
                  amountCents: next.amountCents - next.paidCents,
                  currency: operation.currency,
                  dueDate: next.dueDate,
                  today,
                }),
                data.brand,
              )}
            >
              Recordatorio
            </WhatsAppButton>
          ) : null}
          {validCertificate ? (
            <Button size="lg" variant="outline" onClick={() => openCertificate(validCertificate.code)}>
              <ShieldCheck /> Certificado de Libre de Deuda
            </Button>
          ) : null}
        </div>
      </header>

      {operation.status === "pending_approval" ? <PendingLoans operations={[operation]} /> : null}
      {operation.status === "rejected" ? (
        <p className="rounded-2xl bg-danger-tint px-4 py-3 text-danger-text">Rechazado: {operation.rejectedReason}</p>
      ) : null}

      <section className="grid gap-px overflow-hidden rounded-2xl bg-hairline shadow-card sm:grid-cols-4">
        <Stat label="Total a pagar" cents={operation.totalCents} currency={operation.currency} />
        <Stat label="Pagado" cents={summary.paidCents} currency={operation.currency} tone="success" />
        <Stat label="Falta" cents={summary.outstandingCents} currency={operation.currency} />
        {profit !== null ? (
          <Stat
            label={operation.type === "loan" ? `Ganancia (entregó ${formatMoney(operation.principalCents, operation.currency)})` : "Ganancia estimada"}
            cents={profit}
            currency={operation.currency}
            tone="success"
          />
        ) : (
          <Stat label="Entrega" cents={operation.downPaymentCents} currency={operation.currency} />
        )}
        {operation.status !== "pending_approval" ? (
          <div className="bg-surface px-4 py-3 sm:col-span-4">
            <div className="flex justify-between text-sm text-fg-muted">
              <span>
                <span className="num font-semibold text-ink">{summary.paidCount}</span> de{" "}
                <span className="num">{summary.totalCount}</span> cuotas {FREQUENCY_PLURAL[operation.frequency]}
              </span>
              <span className="num">{Math.round(summary.progress * 100)}%</span>
            </div>
            <ProgressBar value={summary.progress} tone={operation.status === "completed" ? "success" : "ink"} className="mt-2" label="Avance del pago" />
            <InstallmentsBar installments={installments} className="mt-2" />
          </div>
        ) : null}
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
        <section className="grid content-start gap-3">
          <SectionTitle>Cronograma</SectionTitle>
          <div className="rounded-2xl bg-surface px-4 shadow-card">
            <InstallmentTable installments={installments} currency={operation.currency} />
          </div>
        </section>

        <div className="grid content-start gap-6">
          <section className="grid gap-3">
            <SectionTitle>Pagos</SectionTitle>
            {payments.length ? (
              <ul className="divide-y divide-hairline overflow-hidden rounded-2xl bg-surface shadow-card">
                {payments.map((item) => (
                  <PaymentItem key={item.payment.id} item={item} />
                ))}
              </ul>
            ) : (
              <EmptyState title="Todavía no hay pagos" />
            )}
          </section>

          {commission ? (
            <section className="grid gap-3">
              <SectionTitle>Comisión del vendedor</SectionTitle>
              <ul>
                <CommissionCard
                  row={commission}
                  showSeller
                  actions={
                    commission.commission.status === "eligible" ? (
                      <Button
                        variant="success"
                        className="w-full"
                        onClick={() => handleResult(demoActions.payCommission({ commissionId: commission.commission.id }), null)}
                      >
                        <Check /> Liquidar comisión
                      </Button>
                    ) : null
                  }
                />
              </ul>
            </section>
          ) : null}

          {certificates.length ? (
            <section className="grid gap-3">
              <SectionTitle>Certificados</SectionTitle>
              <ul className="grid gap-2">
                {certificates.map((certificate) => (
                  <li key={certificate.id}>
                    <button
                      type="button"
                      onClick={() => openCertificate(certificate.code)}
                      className="flex w-full items-center gap-3 rounded-2xl bg-surface p-4 text-left shadow-card"
                    >
                      <ShieldCheck className={certificate.status === "valid" ? "size-6 text-success-text" : "size-6 text-danger-text"} />
                      <span className="min-w-0 flex-1">
                        <span className="num block font-semibold text-ink">{certificate.code}</span>
                        <span className="block text-sm text-fg-muted">
                          {certificate.status === "valid" ? "Válido" : "Revocado"} · emitido{" "}
                          <span className="num">{formatDateTime(certificate.issuedAt)}</span>
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function Stat({
  label,
  cents,
  currency,
  tone,
}: {
  label: string;
  cents: number;
  currency: "ARS" | "USD";
  tone?: "success";
}) {
  return (
    <div className="bg-surface px-4 py-3">
      <p className="text-sm text-fg-muted">{label}</p>
      <Money cents={cents} currency={currency} className={tone === "success" ? "text-xl font-semibold text-success-text" : "text-xl font-semibold text-ink"} />
    </div>
  );
}

function PaymentItem({ item }: { item: PaymentWithAllocations }) {
  const openReceipt = useUi((s) => s.openReceipt);
  const [voiding, setVoiding] = useState(false);
  const { payment, allocations, collector } = item;
  const voided = payment.status === "voided";
  const recon = voided
    ? { label: "Anulado", tone: "danger" as const }
    : payment.reconciliationStatus === "reconciled"
      ? { label: "Rendido", tone: "success" as const }
      : payment.reconciliationStatus === "pending_owner_verification"
        ? { label: "A validar", tone: "warning" as const }
        : { label: `En mano de ${collector?.firstName ?? "cobrador"}`, tone: "warning" as const };

  return (
    <li className="p-4">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className={voided ? "font-semibold text-fg-subtle line-through" : "font-semibold text-ink"}>
            <span className="num">{payment.receiptNumber}</span>
          </p>
          <p className="text-sm text-fg-muted">
            <span className="num">{formatDateTime(payment.createdAt)}</span> · {METHOD_LABEL[payment.method]} ·{" "}
            {collector?.firstName}
          </p>
          <p className="mt-0.5 text-sm text-fg-subtle">
            {allocations.map((a) => `${installmentLabel(a.installmentNumber)}: ${formatMoney(a.amountCents, payment.currency)}`).join(" · ")}
            {payment.lateFeeCents ? ` · Recargo ${formatMoney(payment.lateFeeCents, payment.currency)}` : ""}
          </p>
          {voided ? <p className="mt-1 text-sm text-danger-text">Motivo: {payment.voidReason}</p> : null}
        </div>
        <div className="flex flex-col items-end gap-1">
          <Money cents={payment.amountCents + payment.lateFeeCents} currency={payment.currency} className="font-semibold text-ink" />
          <Pill tone={recon.tone}>{recon.label}</Pill>
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        <Button variant="outline" size="sm" onClick={() => openReceipt(payment.id)}>
          <FileText /> Ver recibo
        </Button>
        {!voided ? (
          <Button variant="ghost" size="sm" className="text-danger-text" onClick={() => setVoiding(true)}>
            <Ban /> Anular pago
          </Button>
        ) : null}
      </div>
      <ConfirmDialog
        open={voiding}
        onOpenChange={setVoiding}
        title={`¿Anular el pago ${payment.receiptNumber}?`}
        description="No se borra: queda anulado con el motivo. Se descuenta de las cuotas, se reabre la operación si estaba saldada (y se revoca el certificado) y se revisa la comisión."
        confirmLabel="Anular pago"
        tone="destructive"
        reasonLabel="Motivo (obligatorio)"
        reasonPlaceholder="Ej.: se cargó dos veces"
        onConfirm={(reason) =>
          handleResult(
            demoActions.voidPayment({ paymentId: payment.id, reason }),
            (r) => (r.reopened ? "Pago anulado. La operación volvió a estar activa." : "Pago anulado"),
          )
        }
      />
    </li>
  );
}
