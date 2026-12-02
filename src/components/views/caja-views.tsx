"use client";

import { Download, LogOut, ReceiptText } from "lucide-react";
import { useRouter } from "next/navigation";
import { Money } from "@/components/money/money";
import { EmptyState, Panel, Row, StatusPill } from "@/components/shared/bits";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/dates";
import { METHOD_SHORT } from "@/lib/labels";
import { CURRENCIES, formatByCurrency, type MoneyByCurrency } from "@/lib/money";
import { demoActions, useDemoData } from "@/store/demo-store";
import { fullName, paymentContext, paymentTotal, type HandoverRow } from "@/store/selectors";
import { ui } from "@/store/ui-store";
import type { Payment } from "@/types/domain";

/** Lista de cobros (para plata en mano y transferencias). Cada fila abre su recibo. */
export function PaymentRows({ payments, showCollector = false }: { payments: Payment[]; showCollector?: boolean }) {
  const data = useDemoData();
  return (
    <Panel>
      {payments.map((payment) => {
        const context = paymentContext(data, payment);
        return (
          <Row
            key={payment.id}
            onClick={() => ui.show("receipt", payment.id)}
            ariaLabel={`Ver recibo ${payment.receiptNumber}`}
            title={fullName(context.customer)}
            subtitle={
              <>
                {METHOD_SHORT[payment.method]} · {formatDateTime(payment.createdAt)} h
                {payment.reference ? <span className="block font-mono text-[0.8125rem]">{payment.reference}</span> : null}
                {showCollector ? <span className="block">Cobró {context.collector?.firstName ?? "—"}</span> : null}
              </>
            }
            right={<Money cents={paymentTotal(payment)} currency={payment.currency} className="text-base font-semibold text-fg" />}
          />
        );
      })}
    </Panel>
  );
}

function handoverTotal(row: HandoverRow): MoneyByCurrency {
  const total = { ARS: 0, USD: 0 };
  for (const currency of CURRENCIES) {
    total[currency] = row.handover.totals[currency].cashCents + row.handover.totals[currency].transferCents;
  }
  return total;
}

/** Rendiciones ya hechas: inmutables, con su código. */
export function HandoverHistory({ rows, showCollector }: { rows: HandoverRow[]; showCollector: boolean }) {
  if (rows.length === 0) {
    return (
      <EmptyState icon={ReceiptText} title="Todavía no hay rendiciones">
        {showCollector
          ? "Cuando recibas la plata de un cobrador, la rendición queda guardada acá con su código."
          : "Cuando le rindas la plata al dueño, queda guardada acá con su código."}
      </EmptyState>
    );
  }
  return (
    <Panel>
      {rows.map((row) => (
        <div key={row.handover.id} className="px-4 py-3">
          <div className="flex items-baseline justify-between gap-3">
            <p className="font-mono text-[0.9375rem] font-semibold text-fg">{row.handover.code}</p>
            <p className="num text-base font-semibold text-fg">{formatByCurrency(handoverTotal(row))}</p>
          </div>
          <p className="mt-0.5 text-[0.875rem] leading-snug text-fg-muted">
            {formatDateTime(row.handover.createdAt)} h ·{" "}
            {showCollector ? `rindió ${row.collector?.firstName ?? "—"}` : `la recibió ${row.receivedBy?.firstName ?? "—"}`} ·{" "}
            {row.paymentCount === 1 ? "1 cobro" : `${row.paymentCount} cobros`}
          </p>
          {row.voidedAfter.length > 0 ? (
            <StatusPill tone="danger" className="mt-1.5">
              {row.voidedAfter.length === 1 ? "1 cobro anulado después" : `${row.voidedAfter.length} cobros anulados después`}
            </StatusPill>
          ) : null}
        </div>
      ))}
    </Panel>
  );
}

/** Instalar y salir: lo mismo en los tres portales. */
export function DeviceActions() {
  const router = useRouter();
  return (
    <div className="flex flex-col gap-2">
      <Button variant="secondary" block onClick={() => ui.show("install", true)}>
        <Download aria-hidden />
        Instalar en este celular
      </Button>
      <Button
        variant="ghost"
        block
        onClick={() => {
          ui.hideAll();
          demoActions.logout();
          router.push("/login");
        }}
      >
        <LogOut aria-hidden />
        Salir de mi cuenta
      </Button>
    </div>
  );
}
