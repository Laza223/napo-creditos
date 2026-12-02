"use client";

import { ChevronDown, HandCoins, Landmark, ScrollText, Wallet } from "lucide-react";
import { useMemo, useState } from "react";
import { OwnerTransferList } from "@/components/admin/owner-transfers";
import { EmptyState } from "@/components/shared/bits";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Segmented } from "@/components/shared/form-drawer";
import { Money, MoneyPair } from "@/components/shared/money";
import { PaymentRow } from "@/components/shared/payment-row";
import { PageHeader } from "@/components/shared/portal-shell";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/dates";
import { handleResult } from "@/lib/feedback";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import { demoActions, useDemoData } from "@/store/demo-store";
import { moneyInHandByCollector, pendingOwnerTransfers, teamMember, type MoneyInHandRow } from "@/store/selectors";

type Tab = "hand" | "transfers" | "history";

export default function CashPage() {
  const data = useDemoData();
  const [tab, setTab] = useState<Tab>("hand");
  const hand = useMemo(() => moneyInHandByCollector(data), [data]);
  const transfers = useMemo(() => pendingOwnerTransfers(data), [data]);
  const handovers = useMemo(() => [...data.handovers].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)), [data.handovers]);

  return (
    <div className="grid gap-5">
      <PageHeader title="Rendición de caja" description="Lo que juntaron los cobradores y lo que entró directo a tu cuenta." />
      <Segmented<Tab>
        ariaLabel="Sección de caja"
        value={tab}
        onChange={setTab}
        options={[
          { value: "hand", label: <TabLabel label="En mano" count={hand.length} /> },
          { value: "transfers", label: <TabLabel label="Transferencias" count={transfers.length} /> },
          { value: "history", label: "Historial" },
        ]}
      />

      {tab === "hand" ? (
        hand.length ? (
          <ul className="grid gap-4 lg:grid-cols-2">
            {hand.map((row) => (
              <CollectorCard key={row.collectorId} row={row} />
            ))}
          </ul>
        ) : (
          <EmptyState icon={Wallet} title="Nadie tiene plata sin rendir" description="Cuando un cobrador cobre en efectivo o a su cuenta, aparece acá." />
        )
      ) : null}

      {tab === "transfers" ? (
        transfers.length ? (
          <div className="grid gap-3">
            <p className="text-[15px] text-fg-muted">
              Pagos que los vendedores marcaron como “transferencia directa al dueño”. Fijate en tu homebanking y confirmá.
            </p>
            <OwnerTransferList payments={transfers} />
          </div>
        ) : (
          <EmptyState icon={Landmark} title="No hay transferencias para validar" />
        )
      ) : null}

      {tab === "history" ? (
        handovers.length ? (
          <ul className="divide-y divide-hairline overflow-hidden rounded-2xl bg-surface shadow-card">
            {handovers.map((handover) => (
              <li key={handover.id} className="grid gap-2 p-4 sm:grid-cols-[1fr_auto] sm:items-center">
                <div>
                  <p className="font-semibold text-ink">
                    <span className="num">{handover.code}</span> · {teamMember(data, handover.collectorId)?.firstName}
                  </p>
                  <p className="num text-sm text-fg-muted">
                    {formatDateTime(handover.createdAt)} · {handover.paymentIds.length} recibos · recibió{" "}
                    {teamMember(data, handover.receivedById)?.firstName}
                  </p>
                </div>
                <div className="grid gap-0.5 sm:text-right">
                  {(["ARS", "USD"] as const).map((currency) => {
                    const t = handover.totals[currency];
                    if (!t.cashCents && !t.transferCents) return null;
                    return (
                      <p key={currency} className="text-sm text-fg-muted">
                        <Money cents={t.cashCents + t.transferCents} currency={currency} className="text-[15px] font-semibold text-ink" />{" "}
                        <span className="text-xs">
                          (efectivo <span className="num">{formatMoney(t.cashCents, currency)}</span> · transferencia{" "}
                          <span className="num">{formatMoney(t.transferCents, currency)}</span>)
                        </span>
                      </p>
                    );
                  })}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon={ScrollText} title="Todavía no hay rendiciones" />
        )
      ) : null}
    </div>
  );
}

function TabLabel({ label, count }: { label: string; count: number }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      {label}
      {count ? <span className="num rounded-full bg-warning px-1.5 text-xs font-semibold text-black">{count}</span> : null}
    </span>
  );
}

function CollectorCard({ row }: { row: MoneyInHandRow }) {
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const name = row.collector ? `${row.collector.firstName} ${row.collector.lastName}`.trim() : "Cobrador";

  return (
    <li className="overflow-hidden rounded-2xl bg-surface shadow-card">
      <div className="p-5">
        <div className="flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-full bg-warning-tint text-warning-text">
            <HandCoins className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-display text-[17px] font-semibold text-ink">{name}</p>
            <p className="text-sm text-fg-muted">
              <span className="num">{row.payments.length}</span> cobros sin rendir
            </p>
          </div>
        </div>
        <MoneyPair value={row.total} stacked className="mt-4 font-display text-3xl font-semibold text-ink" usdClassName="text-2xl" />
        <dl className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-field p-3 text-sm">
          <div>
            <dt className="text-fg-muted">Efectivo</dt>
            <dd>
              <MoneyPair value={row.cash} stacked className="font-semibold text-ink" />
            </dd>
          </div>
          <div>
            <dt className="text-fg-muted">Transferencia a su cuenta</dt>
            <dd>
              <MoneyPair value={row.transfer} stacked className="font-semibold text-ink" />
            </dd>
          </div>
        </dl>
        <div className="mt-4 grid gap-2 sm:grid-cols-[auto_1fr]">
          <Button variant="ghost" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
            Ver cobros <ChevronDown className={cn("transition-transform", open && "rotate-180")} />
          </Button>
          <Button size="lg" onClick={() => setConfirm(true)}>
            Recibir y rendir caja
          </Button>
        </div>
      </div>
      {open ? (
        <ul className="divide-y divide-hairline border-t border-hairline">
          {row.payments.map((payment) => (
            <PaymentRow key={payment.id} payment={payment} />
          ))}
        </ul>
      ) : null}
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={`¿Recibiste la plata de ${row.collector?.firstName ?? "este cobrador"}?`}
        description={
          <>
            Se registra una rendición que no se puede editar por <MoneyPair value={row.total} className="font-semibold text-ink" /> (
            {row.payments.length} recibos). Su plata en mano vuelve a cero y se revisan sus comisiones.
          </>
        }
        confirmLabel="Sí, recibí la plata"
        onConfirm={() =>
          handleResult(
            demoActions.handoverCash({ collectorId: row.collectorId }),
            (r) => `Rendición ${r.handover.code} registrada`,
            `${row.collector?.firstName ?? "El cobrador"} quedó con $ 0 en mano.`,
          )
        }
      />
    </li>
  );
}
