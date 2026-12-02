"use client";

import { Money } from "@/components/shared/money";
import { InstallmentStatusPill } from "@/components/shared/status-badge";
import { getInstallmentStatus, installmentLabel, remainingCents } from "@/lib/business-rules";
import { formatDayShort } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import { useToday } from "@/store/demo-store";
import type { Currency, Installment } from "@/types/domain";

/** Barra de cuotas: un segmento por cuota, coloreado por estado. */
export function InstallmentsBar({ installments, className }: { installments: Installment[]; className?: string }) {
  const today = useToday();
  return (
    <div className={cn("flex gap-1", className)} aria-hidden>
      {installments
        .filter((i) => i.number > 0)
        .map((installment) => {
          const status = getInstallmentStatus(installment, today);
          return (
            <span
              key={installment.id}
              className={cn(
                "h-2 flex-1 rounded-full",
                status === "paid" && "bg-success",
                status === "overdue" && "bg-danger",
                status === "partial" && "bg-warning",
                status === "pending" && "bg-hairline",
              )}
            />
          );
        })}
    </div>
  );
}

/** Cronograma compacto para el equipo (Dueño y Vendedor). */
export function InstallmentTable({ installments, currency }: { installments: Installment[]; currency: Currency }) {
  const today = useToday();
  return (
    <ol className="divide-y divide-hairline">
      {installments.map((installment) => {
        const status = getInstallmentStatus(installment, today);
        const remaining = remainingCents(installment);
        return (
          <li key={installment.id} className="flex items-center gap-3 py-3">
            <span
              className={cn(
                "num flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold",
                status === "paid" ? "bg-success-tint text-success-text" : "bg-field text-fg-muted",
                status === "overdue" && "bg-danger-tint text-danger-text",
                status === "partial" && "bg-warning-tint text-warning-text",
              )}
            >
              {installment.number === 0 ? "E" : installment.number}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-medium text-ink">{installmentLabel(installment.number)}</p>
              <p className="text-sm text-fg-muted">
                Vence <span className="num">{formatDayShort(installment.dueDate)}</span>
                {installment.paidCents > 0 && remaining > 0 ? (
                  <>
                    {" "}
                    · pagó <span className="num">{formatMoney(installment.paidCents, currency)}</span>, faltan{" "}
                    <span className="num">{formatMoney(remaining, currency)}</span>
                  </>
                ) : null}
              </p>
            </div>
            <div className="flex flex-col items-end gap-1">
              <Money cents={installment.amountCents} currency={currency} className="text-[15px] font-semibold text-ink" />
              <InstallmentStatusPill status={status} />
            </div>
          </li>
        );
      })}
    </ol>
  );
}
