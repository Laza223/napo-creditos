"use client";

import { Check, FileText, X } from "lucide-react";
import Link from "next/link";
import { Money } from "@/components/money/money";
import { DecisionButtons } from "@/components/actions/decision-buttons";
import { FREQUENCY_PLURAL, planInstallmentCents } from "@/lib/business-rules";
import { formatDateTime } from "@/lib/dates";
import { handleResult, toastWithUndo } from "@/lib/feedback";
import { formatMoney } from "@/lib/money";
import { demoActions } from "@/store/demo-store";
import { fullName, paymentTotal, type OperationRow, type PaymentContext } from "@/store/selectors";
import { ui } from "@/store/ui-store";

/** Transferencia que un cobrador mandó directo al dueño: se confirma en 1 toque, con "Deshacer". */
export function TransferCard({ context }: { context: PaymentContext }) {
  const { payment, customer, collector } = context;
  const amount = formatMoney(paymentTotal(payment), payment.currency);
  return (
    <div className="rounded-2xl border border-hairline bg-surface p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[0.875rem] text-fg-muted">Transferencia a tu cuenta</p>
          <p className="truncate text-base font-semibold text-fg">{fullName(customer)}</p>
        </div>
        <Money cents={paymentTotal(payment)} currency={payment.currency} className="shrink-0 text-xl font-bold text-fg" />
      </div>
      <p className="mt-1 text-[0.875rem] leading-snug text-fg-muted">
        La cargó {collector?.firstName ?? "un cobrador"} · {formatDateTime(payment.createdAt)} h
        {payment.reference ? (
          <>
            {" "}
            · comprobante <span className="font-mono text-fg">{payment.reference}</span>
          </>
        ) : null}
      </p>
      <DecisionButtons
        className="mt-4"
        options={[
          { label: "Ver recibo", icon: FileText, tone: "neutral", onClick: () => ui.show("receipt", payment.id) },
          {
            label: "La recibí",
            icon: Check,
            tone: "yes",
            onClick: () => {
              const result = demoActions.confirmOwnerTransfer({ paymentId: payment.id });
              if (handleResult(result, null)) toastWithUndo(`Confirmaste ${amount} de ${fullName(customer)}`, "Ya cuenta como plata tuya.");
            },
          },
        ]}
      />
    </div>
  );
}

/** Préstamo que pidió un vendedor: aprobar o rechazar en 1 toque, con "Deshacer". */
export function LoanRequestCard({ row }: { row: OperationRow }) {
  const { operation, customer, seller } = row;
  const firstName = customer?.firstName ?? "el cliente";
  return (
    <div className="rounded-2xl border border-hairline bg-surface p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[0.875rem] text-fg-muted">{seller?.firstName ?? "Un vendedor"} pide un préstamo</p>
          <p className="truncate text-base font-semibold text-fg">{fullName(customer)}</p>
        </div>
        <Money cents={operation.principalCents} currency={operation.currency} className="shrink-0 text-xl font-bold text-fg" />
      </div>
      <p className="mt-1 text-[0.875rem] leading-snug text-fg-muted">
        Devuelve {formatMoney(operation.totalCents, operation.currency)} en {operation.installmentsCount} cuotas{" "}
        {FREQUENCY_PLURAL[operation.frequency]} de {formatMoney(planInstallmentCents(operation), operation.currency)}. Ganancia{" "}
        <strong className="text-fg">{formatMoney(operation.totalCents - operation.principalCents, operation.currency)}</strong>.{" "}
        <Link href={`/admin/operaciones/${operation.id}`} className="inline-block py-2 font-semibold text-fg underline">
          Ver detalle
        </Link>
      </p>
      <DecisionButtons
        className="mt-4"
        options={[
          {
            label: "Rechazar",
            icon: X,
            tone: "no",
            onClick: () => {
              const result = demoActions.rejectLoan({ operationId: operation.id, reason: "No dejó un motivo escrito." });
              if (handleResult(result, null)) toastWithUndo(`Rechazaste el préstamo de ${firstName}`);
            },
          },
          {
            label: "Aprobar",
            icon: Check,
            tone: "yes",
            onClick: () => {
              const result = demoActions.approveLoan({ operationId: operation.id });
              if (handleResult(result, null)) toastWithUndo(`Aprobaste el préstamo de ${firstName}`, "Las cuotas corren desde hoy.");
            },
          },
        ]}
      />
    </div>
  );
}
