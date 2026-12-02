"use client";

import { Check, X } from "lucide-react";
import { useState } from "react";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Money } from "@/components/shared/money";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/dates";
import { handleResult } from "@/lib/feedback";
import { formatMoney } from "@/lib/money";
import { demoActions, useDemoData } from "@/store/demo-store";
import { customerById, fullName, teamMember } from "@/store/selectors";
import { useUi } from "@/store/ui-store";
import type { Payment } from "@/types/domain";

/** Transferencias directas al dueño cargadas por vendedores: confirmar en 1 clic o anular. */
export function OwnerTransferList({ payments }: { payments: Payment[] }) {
  const data = useDemoData();
  const openReceipt = useUi((s) => s.openReceipt);
  const [voiding, setVoiding] = useState<Payment | null>(null);

  return (
    <>
      <ul className="divide-y divide-hairline overflow-hidden rounded-2xl bg-surface shadow-card">
        {payments.map((payment) => {
          const customer = customerById(data, payment.customerId);
          const collector = teamMember(data, payment.collectedById);
          return (
            <li key={payment.id} className="flex flex-wrap items-center gap-3 p-4">
              <button type="button" onClick={() => openReceipt(payment.id)} className="min-w-0 flex-1 text-left">
                <p className="font-semibold text-ink">
                  {fullName(customer)}{" "}
                  <Money cents={payment.amountCents + payment.lateFeeCents} currency={payment.currency} className="ml-1" />
                </p>
                <p className="text-sm text-fg-muted">
                  Cargó {collector?.firstName} · <span className="num">{formatDateTime(payment.createdAt)}</span>
                  {payment.reference ? (
                    <>
                      {" "}
                      · Ref. <span className="num">{payment.reference}</span>
                    </>
                  ) : null}
                </p>
              </button>
              <div className="flex gap-2">
                <Button variant="ghost" size="sm" onClick={() => setVoiding(payment)}>
                  <X /> Anular
                </Button>
                <Button
                  variant="success"
                  onClick={() =>
                    handleResult(
                      demoActions.confirmOwnerTransfer({ paymentId: payment.id }),
                      `Ingreso confirmado: ${formatMoney(payment.amountCents + payment.lateFeeCents, payment.currency)}`,
                    )
                  }
                >
                  <Check /> Confirmar ingreso
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
      <ConfirmDialog
        open={Boolean(voiding)}
        onOpenChange={(open) => (open ? null : setVoiding(null))}
        title="¿Anular esta transferencia?"
        description="Usalo si la plata nunca llegó a tu cuenta. Se revierte lo que se imputó a las cuotas y queda registrado."
        confirmLabel="Anular transferencia"
        tone="destructive"
        reasonLabel="Motivo (obligatorio)"
        reasonPlaceholder="Ej.: no figura en el homebanking"
        onConfirm={(reason) =>
          voiding ? handleResult(demoActions.voidPayment({ paymentId: voiding.id, reason }), "Transferencia anulada") : false
        }
      />
    </>
  );
}
