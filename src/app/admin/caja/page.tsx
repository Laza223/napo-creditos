"use client";

import { BadgeDollarSign, CircleCheck, Landmark, Wallet } from "lucide-react";
import { useMemo, useState } from "react";
import { MoneyStack } from "@/components/money/money";
import { EmptyState, Initials, Notice, PageHeader, Section } from "@/components/shared/bits";
import { Button } from "@/components/ui/button";
import { HandoverHistory, PaymentRows } from "@/components/views/caja-views";
import { CommissionCard } from "@/components/views/commission-card";
import { TransferCard } from "@/components/views/owner-inbox";
import { formatByCurrency } from "@/lib/money";
import { cn } from "@/lib/utils";
import { useDemoData, useToday } from "@/store/demo-store";
import { commissionRows, commissionTotals, fullName, handoverRows, moneyInHandByCollector, ownerInbox } from "@/store/selectors";
import { ui } from "@/store/ui-store";

type Tab = "hand" | "transfers" | "commissions" | "handovers";

export default function OwnerCashPage() {
  const data = useDemoData();
  const today = useToday();
  const [tab, setTab] = useState<Tab>("hand");

  const inHand = useMemo(() => moneyInHandByCollector(data), [data]);
  const transfers = useMemo(() => ownerInbox(data, today).transfers, [data, today]);
  const commissions = useMemo(() => commissionRows(data), [data]);
  const handovers = useMemo(() => handoverRows(data), [data]);
  const eligibleCount = commissions.filter((row) => row.commission.status === "eligible").length;

  const tabs: { id: Tab; label: string; count: number }[] = [
    { id: "hand", label: "Sin rendir", count: inHand.length },
    { id: "transfers", label: "Transferencias", count: transfers.length },
    { id: "commissions", label: "Comisiones", count: eligibleCount },
    { id: "handovers", label: "Rendiciones", count: 0 },
  ];

  return (
    <>
      <PageHeader title="Caja" subtitle="Dónde está tu plata y qué les debés a los vendedores." />

      <div role="tablist" aria-label="Secciones de la caja" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
        {tabs.map((item) => {
          const selected = item.id === tab;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setTab(item.id)}
              className={cn(
                "flex h-12 shrink-0 items-center gap-2 rounded-full border px-4 text-[0.9375rem] font-semibold transition-colors",
                selected ? "border-ink bg-ink text-on-ink" : "border-line text-fg hover:bg-field",
              )}
            >
              {item.label}
              {item.count > 0 ? (
                <span
                  className={cn(
                    "num grid h-5 min-w-5 place-items-center rounded-full px-1 text-[0.75rem] leading-none font-bold",
                    selected ? "bg-on-ink text-ink" : "bg-warning text-on-warning",
                  )}
                >
                  {item.count}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="mt-5" role="tabpanel">
        {tab === "hand" ? (
          inHand.length === 0 ? (
            <EmptyState icon={Wallet} title="Todo rendido">
              Ningún cobrador tiene plata tuya en la mano. Cuando cobren en efectivo o reciban transferencias en su cuenta, aparece acá.
            </EmptyState>
          ) : (
            <div className="flex flex-col gap-6">
              {inHand.map((row) => (
                <section key={row.collectorId}>
                  <div className="rounded-2xl border border-hairline bg-surface p-4">
                    <div className="flex items-start gap-3">
                      <Initials name={fullName(row.collector)} />
                      <div className="min-w-0 flex-1">
                        <p className="text-base font-semibold text-fg">{fullName(row.collector)}</p>
                        <p className="text-[0.875rem] text-fg-muted">Tiene en la mano</p>
                      </div>
                      <MoneyStack value={row.total} className="items-end" rowClassName="text-[1.625rem] leading-tight font-bold text-fg" />
                    </div>
                    <Button block className="mt-3" onClick={() => ui.show("handover", row.collectorId)}>
                      Recibir plata de {row.collector?.firstName ?? "el cobrador"}
                    </Button>
                  </div>
                  <div className="mt-3">
                    <PaymentRows payments={row.payments} />
                  </div>
                </section>
              ))}
            </div>
          )
        ) : null}

        {tab === "transfers" ? (
          transfers.length === 0 ? (
            <EmptyState icon={Landmark} title="No hay transferencias por confirmar">
              Cuando un cobrador cargue un pago que el cliente transfirió directo a tu alias, lo confirmás acá.
            </EmptyState>
          ) : (
            <div className="flex flex-col gap-3">
              <Notice tone="warning">Antes de tocar “La recibí”, fijate en tu banco que la plata haya entrado.</Notice>
              {transfers.map((context) => (
                <TransferCard key={context.payment.id} context={context} />
              ))}
            </div>
          )
        ) : null}

        {tab === "commissions" ? (
          commissions.length === 0 ? (
            <EmptyState icon={BadgeDollarSign} title="Todavía no hay comisiones">
              Cada venta o préstamo de un vendedor genera una: por defecto, la Cuota 1.
            </EmptyState>
          ) : (
            <>
              <dl className="mb-4 divide-y divide-hairline rounded-2xl border border-hairline bg-surface px-4">
                <div className="flex items-baseline justify-between gap-3 py-3">
                  <dt className="text-[0.9375rem] text-fg">Para pagarles ahora</dt>
                  <dd className="num text-lg font-bold text-success-text">{formatByCurrency(commissionTotals(commissions, "eligible"))}</dd>
                </div>
                <div className="flex items-baseline justify-between gap-3 py-3">
                  <dt className="text-[0.9375rem] text-fg">Pendientes</dt>
                  <dd className="num text-lg font-bold text-fg">{formatByCurrency(commissionTotals(commissions, "pending"))}</dd>
                </div>
              </dl>
              <Notice tone="neutral" icon={CircleCheck} className="mb-4">
                La comisión queda lista para pagar cuando el cliente paga la Cuota 1 y el cobrador ya te entregó esa plata.
              </Notice>
              <div className="flex flex-col gap-3">
                {commissions.map((row) => (
                  <CommissionCard key={row.commission.id} row={row} owner />
                ))}
              </div>
            </>
          )
        ) : null}

        {tab === "handovers" ? (
          <Section>
            <HandoverHistory rows={handovers} showCollector />
          </Section>
        ) : null}
      </div>
    </>
  );
}
