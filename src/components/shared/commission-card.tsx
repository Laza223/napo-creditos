"use client";

import { Money } from "@/components/shared/money";
import { CommissionStatusPill } from "@/components/shared/status-badge";
import { cn } from "@/lib/utils";
import { fullName, type CommissionRow } from "@/store/selectors";
import type * as React from "react";

/** Comisión con el motivo en criollo de por qué está como está. */
export function CommissionCard({
  row,
  showSeller = false,
  actions,
}: {
  row: CommissionRow;
  showSeller?: boolean;
  actions?: React.ReactNode;
}) {
  const { commission, operation, customer, seller, evaluation } = row;
  return (
    <li className="rounded-2xl bg-surface p-4 shadow-card">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-ink">
            {showSeller && seller ? `${seller.firstName} · ` : ""}
            {fullName(customer)}
          </p>
          <p className="truncate text-sm text-fg-muted">
            {operation?.itemName} · <span className="num">{operation?.code}</span>
          </p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <Money cents={commission.amountCents} currency={commission.currency} className="font-display text-lg font-semibold text-ink" />
          <CommissionStatusPill status={commission.status} />
        </div>
      </div>
      <p
        className={cn(
          "mt-3 rounded-lg px-3 py-2 text-sm",
          commission.status === "pending" ? "bg-field text-fg-muted" : "",
          commission.status === "eligible" ? "bg-warning-tint text-warning-text" : "",
          commission.status === "paid" ? "bg-success-tint text-success-text" : "",
        )}
      >
        {evaluation.reason}
      </p>
      {actions ? <div className="mt-3 flex flex-wrap gap-2">{actions}</div> : null}
    </li>
  );
}
