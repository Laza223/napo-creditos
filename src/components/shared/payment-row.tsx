"use client";

import { ChevronRight } from "lucide-react";
import { METHOD_LABEL } from "@/components/shared/documents";
import { Money } from "@/components/shared/money";
import { formatDateTime } from "@/lib/dates";
import { useDemoData } from "@/store/demo-store";
import { customerById, fullName } from "@/store/selectors";
import { useUi } from "@/store/ui-store";
import type { Payment } from "@/types/domain";

/** Cobro en una lista: cliente, recibo, medio y monto. Toca → recibo. */
export function PaymentRow({ payment }: { payment: Payment }) {
  const data = useDemoData();
  const openReceipt = useUi((s) => s.openReceipt);
  const customer = customerById(data, payment.customerId);
  const operation = data.operations.find((o) => o.id === payment.operationId);
  return (
    <li>
      <button
        type="button"
        onClick={() => openReceipt(payment.id)}
        className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-field"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium text-ink">{fullName(customer)}</span>
          <span className="block truncate text-sm text-fg-muted">
            <span className="num">{payment.receiptNumber}</span> · {METHOD_LABEL[payment.method]} ·{" "}
            <span className="num">{formatDateTime(payment.createdAt).slice(0, 5)}</span>
            {operation ? ` · ${operation.itemName}` : ""}
          </span>
        </span>
        <Money cents={payment.amountCents + payment.lateFeeCents} currency={payment.currency} className="font-semibold text-ink" />
        <ChevronRight className="size-4 shrink-0 text-fg-faint" />
      </button>
    </li>
  );
}
