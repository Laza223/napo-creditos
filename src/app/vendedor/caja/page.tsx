"use client";

import { Wallet } from "lucide-react";
import { useMemo } from "react";
import { EmptyState, SectionTitle } from "@/components/shared/bits";
import { CommissionCard } from "@/components/shared/commission-card";
import { Money, MoneyPair } from "@/components/shared/money";
import { PaymentRow } from "@/components/shared/payment-row";
import { PageHeader } from "@/components/shared/portal-shell";
import { formatDateTime } from "@/lib/dates";
import { hasAny } from "@/lib/money";
import { useCurrentMember, useDemoData } from "@/store/demo-store";
import { commissionRows, commissionTotals, moneyInHandByCollector } from "@/store/selectors";

export default function SellerCashPage() {
  const member = useCurrentMember();
  const data = useDemoData();
  const hand = useMemo(() => moneyInHandByCollector(data).find((r) => r.collectorId === member?.id), [data, member?.id]);
  const awaitingOwner = useMemo(
    () =>
      data.payments.filter(
        (p) => p.status === "valid" && p.collectedById === member?.id && p.reconciliationStatus === "pending_owner_verification",
      ),
    [data.payments, member?.id],
  );
  const handovers = useMemo(
    () => data.handovers.filter((h) => h.collectorId === member?.id).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)),
    [data.handovers, member?.id],
  );
  const commissions = useMemo(() => commissionRows(data).filter((r) => r.commission.sellerId === member?.id), [data, member?.id]);

  return (
    <div className="grid gap-7">
      <PageHeader title="Mi Caja" description="Qué plata tenés en mano, qué ya rendiste y cómo vienen tus comisiones." />

      <section className="grid gap-3">
        <div className="rounded-2xl bg-ink p-5 text-on-ink shadow-lift">
          <p className="text-sm font-medium text-white/70">Plata en mano sin rendir</p>
          <MoneyPair value={hand?.total ?? { ARS: 0, USD: 0 }} stacked className="mt-2 font-display text-3xl font-semibold" />
          {hand ? (
            <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-white/15 pt-3 text-sm">
              <div>
                <dt className="text-white/60">Efectivo</dt>
                <dd>
                  <MoneyPair value={hand.cash} stacked className="font-semibold" />
                </dd>
              </div>
              <div>
                <dt className="text-white/60">Transferencias a tu cuenta</dt>
                <dd>
                  <MoneyPair value={hand.transfer} stacked className="font-semibold" />
                </dd>
              </div>
            </dl>
          ) : null}
        </div>
        {hand ? (
          <ul className="divide-y divide-hairline overflow-hidden rounded-2xl bg-surface shadow-card">
            {hand.payments.map((payment) => (
              <PaymentRow key={payment.id} payment={payment} />
            ))}
          </ul>
        ) : (
          <EmptyState icon={Wallet} title="No tenés plata para rendir" description="Cuando cobres en efectivo o a tu cuenta, aparece acá." />
        )}
      </section>

      {awaitingOwner.length ? (
        <section className="grid gap-3">
          <SectionTitle>Transferencias al dueño sin confirmar</SectionTitle>
          <p className="-mt-1 text-sm text-fg-muted">No suman a tu caja. Las confirma Napo cuando le llegan.</p>
          <ul className="divide-y divide-hairline overflow-hidden rounded-2xl bg-surface shadow-card">
            {awaitingOwner.map((payment) => (
              <PaymentRow key={payment.id} payment={payment} />
            ))}
          </ul>
        </section>
      ) : null}

      <section className="grid gap-3">
        <SectionTitle
          action={
            hasAny(commissionTotals(commissions, "eligible")) ? (
              <span className="text-sm text-warning-text">
                Habilitado: <MoneyPair value={commissionTotals(commissions, "eligible")} className="font-semibold" />
              </span>
            ) : null
          }
        >
          Mis comisiones
        </SectionTitle>
        {commissions.length ? (
          <ul className="grid gap-2.5 lg:grid-cols-2">
            {commissions.map((row) => (
              <CommissionCard key={row.commission.id} row={row} />
            ))}
          </ul>
        ) : (
          <EmptyState title="Todavía no tenés comisiones" />
        )}
      </section>

      <section className="grid gap-3">
        <SectionTitle>Rendiciones entregadas</SectionTitle>
        {handovers.length ? (
          <ul className="divide-y divide-hairline overflow-hidden rounded-2xl bg-surface shadow-card">
            {handovers.map((handover) => (
              <li key={handover.id} className="flex items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="num font-medium text-ink">{handover.code}</p>
                  <p className="num text-sm text-fg-muted">
                    {formatDateTime(handover.createdAt)} · {handover.paymentIds.length} recibos
                  </p>
                </div>
                <div className="text-right">
                  {(["ARS", "USD"] as const).map((currency) => {
                    const total = handover.totals[currency].cashCents + handover.totals[currency].transferCents;
                    return total ? (
                      <Money key={currency} cents={total} currency={currency} className="block font-semibold text-ink" />
                    ) : null;
                  })}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="Todavía no rendiste caja" />
        )}
      </section>
    </div>
  );
}
