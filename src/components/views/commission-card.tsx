"use client";

import { useState } from "react";
import { Money } from "@/components/money/money";
import { MoneyField } from "@/components/money/money-field";
import { StatusPill } from "@/components/shared/bits";
import { Field, TextInput } from "@/components/shared/fields";
import { Button } from "@/components/ui/button";
import { handleResult, toastWithUndo } from "@/lib/feedback";
import { COMMISSION_STATUS } from "@/lib/labels";
import { formatMoney } from "@/lib/money";
import { demoActions } from "@/store/demo-store";
import { fullName, type CommissionRow } from "@/store/selectors";

/**
 * Una comisión: cuánto, en qué estado y por qué. El vendedor la ve; el dueño además la liquida,
 * le cambia el monto o la habilita a mano (con motivo, queda registrado).
 */
export function CommissionCard({ row, owner, showSeller = true }: { row: CommissionRow; owner: boolean; showSeller?: boolean }) {
  const { commission, customer, seller, evaluation, operation } = row;
  const status = COMMISSION_STATUS[commission.status];
  const statusLabel = !owner && commission.status === "eligible" ? "Lista para cobrar" : status.label;
  const [mode, setMode] = useState<"idle" | "amount" | "override">("idle");
  const [amount, setAmount] = useState<number | null>(commission.amountCents);
  const [reason, setReason] = useState("");
  const sellerName = seller?.firstName ?? "el vendedor";

  return (
    <div className="rounded-2xl border border-hairline bg-surface p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-base font-semibold text-fg">{fullName(customer)}</p>
          <p className="text-[0.875rem] leading-snug text-fg-muted">
            {operation?.itemName ?? "Crédito"}
            {showSeller ? ` · vendió ${sellerName}` : ""}
          </p>
        </div>
        <Money cents={commission.amountCents} currency={commission.currency} className="shrink-0 text-xl font-bold text-fg" />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1">
        <StatusPill tone={status.tone}>{statusLabel}</StatusPill>
        <p className="min-w-0 text-[0.875rem] leading-snug text-fg-muted">{evaluation.reason}</p>
      </div>

      {owner && commission.status !== "paid" && mode === "idle" ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {commission.status === "eligible" ? (
            <Button
              size="sm"
              onClick={() => {
                const result = demoActions.payCommission({ commissionId: commission.id });
                if (handleResult(result, null)) {
                  toastWithUndo(`Le pagaste ${formatMoney(commission.amountCents, commission.currency)} de comisión a ${sellerName}`);
                }
              }}
            >
              Pagar {formatMoney(commission.amountCents, commission.currency)} a {sellerName}
            </Button>
          ) : (
            <Button variant="secondary" size="sm" onClick={() => setMode("override")}>
              Liberar antes
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={() => setMode("amount")}>
            Cambiar monto
          </Button>
        </div>
      ) : null}

      {mode === "amount" ? (
        <div className="mt-3 flex flex-col gap-2">
          <Field label="Nuevo monto de la comisión">
            {({ id }) => <MoneyField id={id} currency={commission.currency} valueCents={amount} onChangeCents={setAmount} />}
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="ghost" onClick={() => setMode("idle")}>
              Cancelar
            </Button>
            <Button
              disabled={!amount}
              onClick={() => {
                const result = demoActions.updateCommissionAmount({ commissionId: commission.id, amountCents: amount ?? 0 });
                if (handleResult(result, "Comisión actualizada")) setMode("idle");
              }}
            >
              Guardar
            </Button>
          </div>
        </div>
      ) : null}

      {mode === "override" ? (
        <div className="mt-3 flex flex-col gap-2">
          <Field
            label="¿Por qué la liberás antes?"
            hint="Es una excepción: queda guardada con tu nombre y este motivo."
          >
            {({ id, describedBy }) => (
              <TextInput
                id={id}
                aria-describedby={describedBy}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="Ej.: el cliente pagó por transferencia y ya la vi"
                autoComplete="off"
              />
            )}
          </Field>
          {reason.trim().length < 4 ? <p className="text-[0.875rem] text-fg-muted">Escribí el motivo para poder liberarla.</p> : null}
          <div className="grid grid-cols-2 gap-2">
            <Button variant="ghost" onClick={() => setMode("idle")}>
              Cancelar
            </Button>
            <Button
              disabled={reason.trim().length < 4}
              onClick={() => {
                const result = demoActions.overrideCommission({ commissionId: commission.id, reason: reason.trim() });
                if (handleResult(result, null)) setMode("idle");
              }}
            >
              Liberar ahora
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
