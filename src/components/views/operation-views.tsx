"use client";

import { Award, Ban, CalendarClock, MessageCircle } from "lucide-react";
import { Ring } from "@/components/brand/ring";
import { Money } from "@/components/money/money";
import { EmptyState, Notice, Panel, Row, StatusPill } from "@/components/shared/bits";
import { Button } from "@/components/ui/button";
import { FREQUENCY_PLURAL, getInstallmentStatus, installmentLabel, remainingCents } from "@/lib/business-rules";
import { dueLabel, formatDateTime, formatDayLong } from "@/lib/dates";
import { INSTALLMENT_STATUS, METHOD_SHORT, OPERATION_STATUS } from "@/lib/labels";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import { openWhatsapp, reminderMessage, whatsappUrl } from "@/lib/whatsapp";
import { useBrand, useDemoData, useToday } from "@/store/demo-store";
import {
  fullName,
  latestCertificate,
  owedNowCents,
  paymentsOf,
  paymentTotal,
  type AgendaItem,
  type OperationRow,
} from "@/store/selectors";
import { ui } from "@/store/ui-store";
import type { InstallmentStatus } from "@/types/domain";

function ringNext(row: OperationRow, today: string): "pending" | "partial" | "overdue" {
  const next = row.summary.nextInstallment;
  if (!next) return "pending";
  const status = getInstallmentStatus(next, today);
  return status === "overdue" ? "overdue" : status === "partial" ? "partial" : "pending";
}

/** El aro de una operación con "4/6" adentro. */
export function OperationRing({ row, size = 56 }: { row: OperationRow; size?: number }) {
  const today = useToday();
  const { paidCount, totalCount } = row.summary;
  return (
    <Ring total={totalCount} paid={paidCount} next={ringNext(row, today)} size={size} stroke={size >= 96 ? 8 : 5}>
      {paidCount >= totalCount && totalCount > 0 ? undefined : (
        <span className={cn("num leading-none font-bold text-fg", size >= 96 ? "text-2xl" : "text-[0.8125rem]")}>
          {paidCount}/{totalCount}
        </span>
      )}
    </Ring>
  );
}

/** Estado de una operación en una palabra, con su tono. */
export function OperationStatusPill({ row }: { row: OperationRow }) {
  const { operation, summary } = row;
  if (operation.status !== "active") {
    const status = OPERATION_STATUS[operation.status];
    return <StatusPill tone={status.tone}>{status.label}</StatusPill>;
  }
  if (summary.overdueCount > 0) {
    return <StatusPill tone="danger">{summary.overdueCount === 1 ? "1 cuota vencida" : `${summary.overdueCount} cuotas vencidas`}</StatusPill>;
  }
  return <StatusPill tone="success">Al día</StatusPill>;
}

/** Una operación dentro de la ficha de un cliente: progreso, qué sigue y el botón para cobrarla. */
export function OperationCard({ row, href, canCollect }: { row: OperationRow; href: string; canCollect: boolean }) {
  const today = useToday();
  const { operation, summary } = row;
  const next = summary.nextInstallment;
  const collectible = canCollect && operation.status === "active" && summary.outstandingCents > 0;
  return (
    <div className="rounded-2xl border border-hairline bg-surface">
      <Row
        href={href}
        leading={<OperationRing row={row} />}
        title={operation.itemName}
        subtitle={
          <>
            <span className="font-mono text-[0.8125rem]">{operation.code}</span> · {operation.installmentsCount} cuotas{" "}
            {FREQUENCY_PLURAL[operation.frequency]}
          </>
        }
        className="rounded-t-2xl"
      />
      <div className="flex items-center justify-between gap-3 border-t border-hairline px-4 py-3">
        <div className="min-w-0">
          <OperationStatusPill row={row} />
          {operation.status === "active" && next ? (
            <p className="mt-1.5 text-[0.875rem] text-fg-muted">
              {installmentLabel(next.number)} · {dueLabel(next.dueDate, today).toLowerCase()}
            </p>
          ) : null}
        </div>
        {collectible ? (
          <Button size="sm" onClick={() => ui.show("payment", operation.id)}>
            Cobrar {formatMoney(owedNowCents(row), operation.currency)}
          </Button>
        ) : operation.status === "active" || operation.status === "pending_approval" ? (
          <span className="text-right text-[0.875rem] text-fg-muted">
            Debe
            <Money cents={summary.outstandingCents} currency={operation.currency} className="block text-base font-semibold text-fg" />
          </span>
        ) : null}
      </div>
    </div>
  );
}

const STATUS_DOT: Record<InstallmentStatus, string> = {
  paid: "bg-success",
  overdue: "bg-danger",
  partial: "bg-warning",
  pending: "bg-line",
};

/** Cronograma como lista (sin tabla): una cuota por renglón, con su estado en palabras. */
export function InstallmentList({ row, voice = "staff" }: { row: OperationRow; voice?: "staff" | "customer" }) {
  const today = useToday();
  const { operation } = row;
  return (
    <Panel>
      {row.installments.map((installment) => {
        const status = getInstallmentStatus(installment, today);
        const label = INSTALLMENT_STATUS[status];
        const remaining = remainingCents(installment);
        return (
          <div key={installment.id} className="flex items-center gap-3 px-4 py-3">
            <span className={cn("size-2.5 shrink-0 rounded-full", STATUS_DOT[status])} aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="text-base font-semibold text-fg">{installmentLabel(installment.number)}</p>
              <p className="text-[0.875rem] leading-snug text-fg-muted">
                {status === "paid"
                  ? `Vencimiento: ${formatDayLong(installment.dueDate, { weekday: false })}`
                  : dueLabel(installment.dueDate, today)}
                {installment.paidCents > 0 && remaining > 0
                  ? ` · ${voice === "customer" ? "pagaste" : "pagó"} ${formatMoney(installment.paidCents, operation.currency)}, faltan ${formatMoney(remaining, operation.currency)}`
                  : ""}
              </p>
            </div>
            <div className="shrink-0 text-right">
              <Money cents={installment.amountCents} currency={operation.currency} className="block text-base font-semibold text-fg" />
              <StatusPill tone={label.tone} className="mt-1">
                {label.label}
              </StatusPill>
            </div>
          </div>
        );
      })}
    </Panel>
  );
}

/** Pagos de una operación. Cada uno abre su recibo; los anulados quedan a la vista, tachados. */
export function PaymentList({
  operationId,
  voice = "staff",
}: {
  operationId: string;
  /** El cliente ve solo sus pagos válidos, sin el estado de rendición (eso es interno). */
  voice?: "staff" | "customer";
}) {
  const data = useDemoData();
  const showReconciliation = voice === "staff";
  const payments = paymentsOf(data, operationId).filter((p) => voice === "staff" || p.payment.status === "valid");
  if (payments.length === 0) {
    return (
      <EmptyState icon={CalendarClock} title="Todavía no hay pagos">
        {voice === "customer" ? "Cuando pagues tu primera cuota, el recibo aparece acá." : "Cuando se cobre la primera cuota, el recibo aparece acá."}
      </EmptyState>
    );
  }
  return (
    <Panel>
      {payments.map(({ payment, collector }) => {
        const voided = payment.status === "voided";
        return (
          <Row
            key={payment.id}
            onClick={() => ui.show("receipt", payment.id)}
            ariaLabel={`Ver recibo ${payment.receiptNumber}`}
            title={
              <span className={cn("num", voided && "text-fg-muted line-through")}>
                {formatMoney(paymentTotal(payment), payment.currency)}
              </span>
            }
            subtitle={
              <>
                <span className="font-mono text-[0.8125rem]">{payment.receiptNumber}</span> · {formatDateTime(payment.createdAt)} h
                <span className="block">
                  {METHOD_SHORT[payment.method]}
                  {voice === "staff" ? ` · cobró ${collector?.firstName ?? "—"}` : ""}
                </span>
              </>
            }
            right={
              voided ? (
                <StatusPill tone="danger" icon={Ban}>
                  Anulado
                </StatusPill>
              ) : showReconciliation ? (
                payment.reconciliationStatus === "reconciled" ? (
                  <StatusPill tone="success">Rendido</StatusPill>
                ) : payment.reconciliationStatus === "unreconciled" ? (
                  <StatusPill tone="warning">Sin rendir</StatusPill>
                ) : (
                  <StatusPill tone="warning">Por confirmar</StatusPill>
                )
              ) : null
            }
          />
        );
      })}
    </Panel>
  );
}

/** Aviso del Libre de Deuda de una operación: vigente (verde) o revocado (rojo). */
export function CertificateNotice({ operationId, voice = "staff" }: { operationId: string; voice?: "staff" | "customer" }) {
  const data = useDemoData();
  const certificate = latestCertificate(data, operationId);
  if (!certificate) return null;
  const revoked = certificate.status === "revoked";
  return (
    <Notice
      tone={revoked ? "danger" : "success"}
      icon={revoked ? Ban : Award}
      title={revoked ? "Libre de Deuda anulado" : "Libre de Deuda emitido"}
    >
      <span className="font-mono">{certificate.code}</span>
      {revoked && certificate.revokeReason && voice === "staff" ? ` · ${certificate.revokeReason}` : ""}
      <Button variant="secondary" size="sm" className="mt-2 flex" onClick={() => ui.show("certificate", certificate.code)}>
        Ver el certificado
      </Button>
    </Notice>
  );
}

/** Cobros para hacer: una fila por operación. Tocar la fila abre el cobro con el monto ya cargado. */
export function AgendaList({ items, showSeller = false }: { items: AgendaItem[]; showSeller?: boolean }) {
  const today = useToday();
  const brand = useBrand();
  return (
    <Panel>
      {items.map((item) => {
        const { operation, customer, installment, kind } = item;
        const owed = owedNowCents(item);
        return (
          <div key={operation.id} className="flex items-stretch">
            <Row
              className="flex-1"
              onClick={() => ui.show("payment", operation.id)}
              ariaLabel={`Cobrar ${formatMoney(owed, operation.currency)} a ${fullName(customer)}`}
              title={fullName(customer)}
              subtitle={
                <>
                  {operation.itemName} · {installmentLabel(installment.number)}
                  <span className={cn("block", kind === "overdue" && "font-medium text-danger-text")}>
                    {dueLabel(installment.dueDate, today)}
                    {showSeller && item.seller ? ` · ${item.seller.firstName}` : ""}
                  </span>
                </>
              }
              right={<Money cents={owed} currency={operation.currency} className="text-base font-semibold text-fg" />}
            />
            {kind === "overdue" && customer ? (
              <button
                type="button"
                aria-label={`Recordarle a ${customer.firstName} por WhatsApp`}
                onClick={() =>
                  openWhatsapp(
                    whatsappUrl(
                      customer.phone,
                      reminderMessage({
                        brand,
                        customerFirstName: customer.firstName,
                        itemName: operation.itemName,
                        installmentNumber: installment.number,
                        amountCents: remainingCents(installment),
                        currency: operation.currency,
                        dueDate: installment.dueDate,
                        today,
                      }),
                      brand,
                    ),
                  )
                }
                className="grid w-14 shrink-0 place-items-center border-l border-hairline text-fg-muted hover:bg-field hover:text-fg"
              >
                <MessageCircle className="size-6" aria-hidden />
              </button>
            ) : null}
          </div>
        );
      })}
    </Panel>
  );
}
