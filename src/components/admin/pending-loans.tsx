"use client";

import { Check, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Money } from "@/components/shared/money";
import { Button } from "@/components/ui/button";
import { FREQUENCY_PLURAL, splitInstallments } from "@/lib/business-rules";
import { formatDni } from "@/lib/codes";
import { formatDateTime } from "@/lib/dates";
import { handleResult } from "@/lib/feedback";
import { formatMoney } from "@/lib/money";
import { demoActions, useDemoData } from "@/store/demo-store";
import { customerBalance, customerById, fullName, teamMember } from "@/store/selectors";
import { useToday } from "@/store/demo-store";
import type { Operation } from "@/types/domain";

/** Préstamos cargados por vendedores que esperan el OK del dueño. */
export function PendingLoans({ operations }: { operations: Operation[] }) {
  const data = useDemoData();
  const today = useToday();
  const [rejecting, setRejecting] = useState<Operation | null>(null);

  return (
    <>
      <ul className="grid gap-3 lg:grid-cols-2">
        {operations.map((operation) => {
          const customer = customerById(data, operation.customerId);
          const seller = teamMember(data, operation.sellerId);
          const balance = customerBalance(data, operation.customerId, today);
          const cuota = splitInstallments(operation.totalCents, operation.installmentsCount)[0] ?? 0;
          return (
            <li key={operation.id} className="rounded-2xl border border-warning/40 bg-surface p-4 shadow-card">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link href={`/admin/clientes/${operation.customerId}`} className="font-display text-[17px] font-semibold text-ink hover:underline">
                    {fullName(customer)}
                  </Link>
                  <p className="num text-sm text-fg-muted">
                    DNI {customer ? formatDni(customer.dni) : "—"} · pidió {seller?.firstName ?? "—"} ·{" "}
                    {formatDateTime(operation.createdAt).slice(11)}
                  </p>
                </div>
                <span className="num rounded-full bg-warning-tint px-2.5 py-1 text-xs font-semibold text-warning-text">
                  {operation.code}
                </span>
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-3">
                <div>
                  <dt className="text-sm text-fg-muted">Se le entrega</dt>
                  <dd>
                    <Money cents={operation.principalCents} currency={operation.currency} className="font-display text-2xl font-semibold text-ink" />
                  </dd>
                </div>
                <div>
                  <dt className="text-sm text-fg-muted">Devuelve</dt>
                  <dd>
                    <Money cents={operation.totalCents} currency={operation.currency} className="font-display text-2xl font-semibold text-ink" />
                  </dd>
                </div>
              </dl>
              <p className="mt-2 text-[15px] text-fg">
                <span className="num">{operation.installmentsCount}</span> cuotas {FREQUENCY_PLURAL[operation.frequency]} de{" "}
                <span className="num font-semibold">{formatMoney(cuota, operation.currency)}</span> · ganancia{" "}
                <span className="num font-semibold text-success-text">
                  {formatMoney(operation.totalCents - operation.principalCents, operation.currency)}
                </span>
              </p>
              {operation.notes ? <p className="mt-2 rounded-lg bg-field px-3 py-2 text-sm text-fg-muted">“{operation.notes}”</p> : null}
              <p className="mt-2 text-sm text-fg-subtle">
                {balance.activeCount
                  ? `Ya tiene ${balance.activeCount} operación activa${balance.overdue.ARS || balance.overdue.USD ? ", con atraso" : ", al día"}.`
                  : "Cliente nuevo: no tiene otras operaciones."}
              </p>
              <div className="mt-4 grid grid-cols-[auto_1fr] gap-2">
                <Button variant="outline" size="lg" onClick={() => setRejecting(operation)}>
                  <X /> Rechazar
                </Button>
                <Button
                  size="lg"
                  onClick={() =>
                    handleResult(
                      demoActions.approveLoan({ operationId: operation.id }),
                      (r) => `Préstamo aprobado y activo · ${r.operation.code}`,
                      `Las cuotas empiezan a correr desde hoy. Ya podés entregarle ${formatMoney(operation.principalCents, operation.currency)}.`,
                    )
                  }
                >
                  <Check /> Aprobar y activar
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
      <ConfirmDialog
        open={Boolean(rejecting)}
        onOpenChange={(open) => (open ? null : setRejecting(null))}
        title="¿Rechazar este préstamo?"
        description="El vendedor lo va a ver como rechazado, con el motivo."
        confirmLabel="Rechazar préstamo"
        tone="destructive"
        reasonLabel="Motivo (obligatorio)"
        reasonPlaceholder="Ej.: tiene otra deuda atrasada"
        onConfirm={(reason) =>
          rejecting ? handleResult(demoActions.rejectLoan({ operationId: rejecting.id, reason }), "Préstamo rechazado") : false
        }
      />
    </>
  );
}
