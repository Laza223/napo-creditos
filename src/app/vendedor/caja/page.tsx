"use client";

import { BadgeDollarSign, Wallet } from "lucide-react";
import { useMemo } from "react";
import { Money } from "@/components/money/money";
import { EmptyState, Notice, PageHeader, Section } from "@/components/shared/bits";
import { Switch } from "@/components/ui/switch";
import { DeviceActions, HandoverHistory, PaymentRows } from "@/components/views/caja-views";
import { CommissionCard } from "@/components/views/commission-card";
import { CURRENCIES, formatMoney } from "@/lib/money";
import { useCurrentMember, useDemoData, useOwnerName } from "@/store/demo-store";
import { usePrefs } from "@/store/prefs-store";
import { awaitingOwnerBy, handoverRows, moneyInHandByCollector, sellerCommissions } from "@/store/selectors";

export default function SellerCashPage() {
  const data = useDemoData();
  const me = useCurrentMember();
  const ownerName = useOwnerName();
  const sunMode = usePrefs((s) => s.sunMode);
  const toggleSunMode = usePrefs((s) => s.toggleSunMode);
  const myId = me?.id ?? "";

  const inHand = useMemo(() => moneyInHandByCollector(data).find((row) => row.collectorId === myId), [data, myId]);
  const awaiting = useMemo(() => awaitingOwnerBy(data, myId), [data, myId]);
  const commissions = useMemo(() => sellerCommissions(data, myId), [data, myId]);
  const handovers = useMemo(() => handoverRows(data, myId), [data, myId]);

  return (
    <>
      <PageHeader title="Mi caja" subtitle={`La plata que cobraste y todavía no le rendiste a ${ownerName}.`} />

      {inHand ? (
        <>
          <div className="rounded-2xl border border-hairline bg-surface">
            {CURRENCIES.filter((currency) => inHand.total[currency] !== 0).map((currency, index) => (
              <div key={currency} className={index > 0 ? "border-t border-hairline px-4 py-4" : "px-4 py-4"}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-[0.9375rem] text-fg-muted">{currency === "ARS" ? "Pesos en mano" : "Dólares en mano"}</span>
                  <Money cents={inHand.total[currency]} currency={currency} className="text-[2rem] leading-none font-bold text-fg" />
                </div>
                <div className="mt-2 flex justify-between gap-3 text-[0.875rem] text-fg-muted">
                  <span>
                    Efectivo <strong className="num text-fg">{formatMoney(inHand.cash[currency], currency)}</strong>
                  </span>
                  <span>
                    Te transfirieron <strong className="num text-fg">{formatMoney(inHand.transfer[currency], currency)}</strong>
                  </span>
                </div>
              </div>
            ))}
          </div>
          <Notice tone="warning" className="mt-3" title={`Llevásela a ${ownerName}`}>
            Cuando él la reciba, la marca como rendida desde su celular y tu plata en mano vuelve a $ 0.
          </Notice>
          <Section title={inHand.payments.length === 1 ? "El cobro que tenés en mano" : `Los ${inHand.payments.length} cobros que tenés en mano`}>
            <PaymentRows payments={inHand.payments} />
          </Section>
        </>
      ) : (
        <EmptyState icon={Wallet} title="No tenés plata en mano">
          Lo que cobres en efectivo o te transfieran a vos aparece acá hasta que se lo rindas a {ownerName}.
        </EmptyState>
      )}

      {awaiting.length > 0 ? (
        <Section title={`Transferencias que confirma ${ownerName}`}>
          <PaymentRows payments={awaiting.map((context) => context.payment)} />
          <p className="mt-2 text-[0.875rem] text-fg-muted">
            Fueron directo a la cuenta de {ownerName}. No suman a tu plata en mano.
          </p>
        </Section>
      ) : null}

      <Section title="Mis comisiones">
        {commissions.length === 0 ? (
          <EmptyState icon={BadgeDollarSign} title="Todavía no tenés comisiones">
            Por cada venta o préstamo tuyo te llevás la Cuota 1, cuando esté pagada y rendida.
          </EmptyState>
        ) : (
          <div className="flex flex-col gap-3">
            {commissions.map((row) => (
              <CommissionCard key={row.commission.id} row={row} owner={false} showSeller={false} />
            ))}
          </div>
        )}
      </Section>

      <Section title="Rendiciones anteriores">
        <HandoverHistory rows={handovers} showCollector={false} />
      </Section>

      <Section title="Este celular">
        <div className="mb-3 flex items-center gap-3 rounded-xl border border-hairline bg-surface px-3.5 py-3">
          <label htmlFor="sun-mode" className="min-w-0 flex-1">
            <span className="block text-[0.9375rem] font-semibold text-fg">Modo sol</span>
            <span className="block text-[0.875rem] text-fg-muted">Pantalla blanca con letra negra, para leer bien en la calle.</span>
          </label>
          <Switch id="sun-mode" checked={sunMode} onCheckedChange={toggleSunMode} />
        </div>
        <DeviceActions />
      </Section>
    </>
  );
}
