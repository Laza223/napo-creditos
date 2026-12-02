"use client";

import { ChevronDown, FileText, HandCoins, KeyRound, ShieldCheck, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { CopyButton, EmptyState, WhatsAppButton } from "@/components/shared/bits";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { InstallmentsBar, InstallmentTable } from "@/components/shared/installment-table";
import { Money } from "@/components/shared/money";
import { OperationStatusPill } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { formatDni, formatPhone } from "@/lib/codes";
import { formatDateTime } from "@/lib/dates";
import { handleResult } from "@/lib/feedback";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import { accessMessage, whatsappUrl } from "@/lib/whatsapp";
import { demoActions, useDemoData, useSession, useToday } from "@/store/demo-store";
import { certificateOf, customerOperations, fullName, paymentsOf, type OperationRow } from "@/store/selectors";
import { useUi } from "@/store/ui-store";

/** Ficha de cliente para el equipo: datos, acceso al portal, operaciones y cobro en 1 toque. */
export function CustomerDetail({ customerId, operationHref }: { customerId: string; operationHref?: (id: string) => string }) {
  const data = useDemoData();
  const today = useToday();
  const session = useSession();
  const openSale = useUi((s) => s.openSale);
  const openLoan = useUi((s) => s.openLoan);
  const [confirmPin, setConfirmPin] = useState(false);
  const customer = data.customers.find((c) => c.id === customerId);
  if (!customer) return <EmptyState title="No encontramos este cliente" />;
  const operations = customerOperations(data, customer.id, today);
  const portalUrl = typeof window === "undefined" ? "/login" : `${window.location.origin}/login`;
  const access = whatsappUrl(
    customer.phone,
    accessMessage({ brand: data.brand, customerFirstName: customer.firstName, dni: customer.dni, pin: customer.pin, portalUrl }),
    data.brand,
  );

  return (
    <div className="grid gap-5">
      <div className="rounded-2xl bg-surface p-5 shadow-card">
        <div className="flex items-center gap-4">
          <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-ink font-display text-lg font-semibold text-on-ink">
            {customer.firstName.charAt(0)}
            {customer.lastName.charAt(0)}
          </span>
          <div className="min-w-0">
            <h1 className="font-display text-2xl font-semibold text-ink">{fullName(customer)}</h1>
            <p className="num text-[15px] text-fg-muted">
              DNI {formatDni(customer.dni)} · {formatPhone(customer.phone)}
            </p>
          </div>
        </div>
        {customer.notes ? <p className="mt-3 rounded-lg bg-field px-3 py-2 text-sm text-fg-muted">{customer.notes}</p> : null}
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-hairline pt-4">
          <span className="flex items-center gap-2 text-sm text-fg-muted">
            <KeyRound className="size-4" /> Código de acceso:{" "}
            <span className="num font-semibold tracking-[0.2em] text-ink">{customer.pin}</span>
          </span>
          <div className="ml-auto flex flex-wrap gap-2">
            <WhatsAppButton url={access} size="sm">
              Enviar acceso
            </WhatsAppButton>
            {session?.role === "owner" ? (
              <Button variant="outline" size="sm" onClick={() => setConfirmPin(true)}>
                Resetear código
              </Button>
            ) : (
              <CopyButton text={customer.pin} label="Copiar" copiedMessage="Código copiado" size="sm" />
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" size="lg" onClick={() => openSale({ customerId: customer.id })}>
          <ShoppingBag /> Nueva venta
        </Button>
        <Button variant="outline" size="lg" onClick={() => openLoan({ customerId: customer.id })}>
          <HandCoins /> {session?.role === "owner" ? "Nuevo préstamo" : "Pedir préstamo"}
        </Button>
      </div>

      <section className="grid gap-3">
        <h2 className="font-display text-[17px] font-semibold text-ink">Cuenta corriente</h2>
        {operations.length === 0 ? (
          <EmptyState title="Todavía no tiene compras ni préstamos" />
        ) : (
          operations.map((row) => <OperationCard key={row.operation.id} row={row} href={operationHref?.(row.operation.id)} />)
        )}
      </section>

      <ConfirmDialog
        open={confirmPin}
        onOpenChange={setConfirmPin}
        title="¿Generar un código nuevo?"
        description="El código anterior deja de funcionar. Después mandale el nuevo por WhatsApp."
        confirmLabel="Generar código nuevo"
        onConfirm={() => {
          const result = demoActions.resetCustomerPin({ customerId: customer.id });
          return handleResult(result, (r) => `Código nuevo: ${r.customer.pin}`);
        }}
      />
    </div>
  );
}

function OperationCard({ row, href }: { row: OperationRow; href?: string }) {
  const data = useDemoData();
  const openPayment = useUi((s) => s.openPayment);
  const openReceipt = useUi((s) => s.openReceipt);
  const openCertificate = useUi((s) => s.openCertificate);
  const [open, setOpen] = useState(false);
  const { operation, summary, installments } = row;
  const payments = paymentsOf(data, operation.id).filter((p) => p.payment.status === "valid").slice(0, 4);
  const certificate = certificateOf(data, operation.id);

  return (
    <article className="rounded-2xl bg-surface p-4 shadow-card">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          {href ? (
            <Link href={href} className="font-semibold text-ink hover:underline">
              {operation.itemName}
            </Link>
          ) : (
            <p className="font-semibold text-ink">{operation.itemName}</p>
          )}
          <p className="num text-sm text-fg-subtle">
            {operation.code} · {operation.type === "sale" ? "Venta financiada" : "Préstamo en efectivo"}
          </p>
        </div>
        <OperationStatusPill status={operation.status} />
      </div>

      {operation.status !== "pending_approval" ? (
        <>
          <InstallmentsBar installments={installments} className="mt-3" />
          <div className="mt-2 flex justify-between text-sm text-fg-muted">
            <span>
              <span className="num font-medium text-ink">{summary.paidCount}</span> de{" "}
              <span className="num">{summary.totalCount}</span> cuotas
            </span>
            <span>
              Falta <Money cents={summary.outstandingCents} currency={operation.currency} className="font-semibold text-ink" />
            </span>
          </div>
        </>
      ) : (
        <p className="mt-3 rounded-lg bg-warning-tint px-3 py-2 text-sm text-warning-text">
          Esperando aprobación del dueño ·{" "}
          <span className="num">{formatMoney(operation.principalCents, operation.currency)}</span> a devolver{" "}
          <span className="num">{formatMoney(operation.totalCents, operation.currency)}</span>
        </p>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        {operation.status === "active" ? (
          <Button size="lg" className="flex-1" onClick={() => openPayment(operation.id)}>
            <HandCoins /> Cobrar
          </Button>
        ) : null}
        {certificate ? (
          <Button variant="outline" size="lg" className="flex-1" onClick={() => openCertificate(certificate.code)}>
            <ShieldCheck /> Libre de deuda
          </Button>
        ) : null}
        {operation.status !== "pending_approval" ? (
          <Button variant="ghost" size="lg" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
            Cuotas <ChevronDown className={cn("transition-transform", open && "rotate-180")} />
          </Button>
        ) : null}
      </div>

      {open ? (
        <div className="mt-3 border-t border-hairline pt-1">
          <InstallmentTable installments={installments} currency={operation.currency} />
          {payments.length ? (
            <div className="mt-2 grid gap-1.5">
              <p className="text-sm font-semibold text-fg-muted">Últimos pagos</p>
              {payments.map(({ payment }) => (
                <button
                  key={payment.id}
                  type="button"
                  onClick={() => openReceipt(payment.id)}
                  className="flex items-center gap-3 rounded-lg bg-field px-3 py-2 text-left text-sm"
                >
                  <FileText className="size-4 text-fg-muted" />
                  <span className="num flex-1 text-fg">
                    {payment.receiptNumber} · {formatDateTime(payment.createdAt)}
                  </span>
                  <Money cents={payment.amountCents + payment.lateFeeCents} currency={payment.currency} className="font-semibold text-ink" />
                </button>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}
