"use client";

import { ArrowRight, HandCoins, Landmark } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import type * as React from "react";
import { NewOperationButton } from "@/components/admin/new-operation-button";
import { OwnerTransferList } from "@/components/admin/owner-transfers";
import { PendingLoans } from "@/components/admin/pending-loans";
import { AgendaEmpty, AgendaSection } from "@/components/shared/agenda-list";
import { SearchInput, SectionTitle } from "@/components/shared/bits";
import { MoneyPair } from "@/components/shared/money";
import { PageHeader } from "@/components/shared/portal-shell";
import { Button } from "@/components/ui/button";
import { formatDayLong } from "@/lib/dates";
import type { MoneyByCurrency } from "@/lib/money";
import { cn } from "@/lib/utils";
import { useDemoData, useToday } from "@/store/demo-store";
import { agenda, moneyInHandByCollector, ownerKpis, pendingOwnerTransfers } from "@/store/selectors";

export default function ControlTowerPage() {
  const data = useDemoData();
  const today = useToday();
  const [query, setQuery] = useState("");

  const hand = useMemo(() => moneyInHandByCollector(data), [data]);
  const transfers = useMemo(() => pendingOwnerTransfers(data), [data]);
  const kpis = useMemo(() => ownerKpis(data, today), [data, today]);
  const pendingLoans = useMemo(() => data.operations.filter((o) => o.status === "pending_approval"), [data.operations]);
  const list = useMemo(() => agenda(data, today, { query }), [data, today, query]);
  const handTotal = hand.reduce<MoneyByCurrency>(
    (acc, row) => ({ ARS: acc.ARS + row.total.ARS, USD: acc.USD + row.total.USD }),
    { ARS: 0, USD: 0 },
  );
  const handCount = hand.reduce((sum, row) => sum + row.payments.length, 0);
  const transfersTotal = transfers.reduce<MoneyByCurrency>(
    (acc, p) => ({ ...acc, [p.currency]: acc[p.currency] + p.amountCents + p.lateFeeCents }),
    { ARS: 0, USD: 0 },
  );
  const weekday = formatDayLong(today);

  return (
    <div className="grid gap-7">
      <PageHeader
        title="Torre de Control"
        description={weekday.charAt(0).toUpperCase() + weekday.slice(1)}
        actions={<NewOperationButton />}
      />

      {hand.length ? (
        <section
          aria-labelledby="hand-title"
          className="overflow-hidden rounded-2xl border border-warning/50 bg-warning-tint shadow-card"
        >
          <div className="flex flex-wrap items-end justify-between gap-4 p-5">
            <div>
              <p id="hand-title" className="flex items-center gap-2 text-[15px] font-semibold text-warning-text">
                <HandCoins className="size-5" /> Plata en mano de cobradores (sin rendir)
              </p>
              <MoneyPair value={handTotal} className="mt-2 font-display text-[32px] leading-tight font-semibold text-ink" />
              <p className="mt-1 text-sm text-fg-muted">
                <span className="num">{handCount}</span> cobros · {hand.map((row) => row.collector?.firstName).join(" y ")}
              </p>
            </div>
            <Button asChild size="lg">
              <Link href="/admin/caja">
                Rendir caja <ArrowRight />
              </Link>
            </Button>
          </div>
          <ul className="grid divide-y divide-warning/25 border-t border-warning/30 bg-surface/60 sm:grid-cols-2 sm:divide-x sm:divide-y-0">
            {hand.map((row) => (
              <li key={row.collectorId} className="flex items-center justify-between gap-3 px-5 py-3">
                <span className="font-medium text-ink">{row.collector?.firstName}</span>
                <MoneyPair value={row.total} className="text-[15px] font-semibold text-ink" />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {transfers.length ? (
        <section className="grid gap-3" aria-labelledby="transfers-title">
          <div className="flex flex-wrap items-center gap-2">
            <Landmark className="size-5 text-fg-muted" />
            <h2 id="transfers-title" className="font-display text-[17px] font-semibold text-ink">
              Transferencias directas para validar en tu homebanking
            </h2>
            <MoneyPair value={transfersTotal} className="text-[15px] font-semibold text-fg-muted" />
          </div>
          <OwnerTransferList payments={transfers} />
        </section>
      ) : null}

      <section aria-label="Indicadores" className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-hairline shadow-card lg:grid-cols-4">
        <Kpi label="Capital en la calle" value={kpis.capitalOnStreet} hint="Saldo pendiente total" />
        <Kpi label="Cobrado hoy" value={kpis.collectedToday} hint={<>Semana: <MoneyPair value={kpis.collectedWeek} /></>} />
        <Kpi
          label="Vencen hoy"
          value={kpis.dueToday.amount}
          hint={`${kpis.dueToday.count} ${kpis.dueToday.count === 1 ? "cuota" : "cuotas"}`}
        />
        <Kpi
          label="Vencidas"
          value={kpis.overdue.amount}
          hint={`${kpis.overdue.count} ${kpis.overdue.count === 1 ? "cuota" : "cuotas"}`}
          danger={kpis.overdue.count > 0}
        />
      </section>

      {pendingLoans.length ? (
        <section className="grid gap-3">
          <SectionTitle>
            Préstamos para aprobar{" "}
            <span className="num ml-1 rounded-full bg-warning px-2 py-0.5 text-sm text-black">{pendingLoans.length}</span>
          </SectionTitle>
          <PendingLoans operations={pendingLoans} />
        </section>
      ) : null}

      <section className="grid gap-4">
        <SectionTitle>Agenda de cobros</SectionTitle>
        <SearchInput value={query} onChange={setQuery} />
        {list.overdue.length + list.today.length + list.upcoming.length === 0 ? (
          <AgendaEmpty query={query} />
        ) : (
          <div className="grid gap-6">
            <AgendaSection title="VENCIDOS" items={list.overdue} tone="danger" detailHref={(i) => `/admin/operaciones/${i.operation.id}`} />
            <AgendaSection title="VENCEN HOY" items={list.today} detailHref={(i) => `/admin/operaciones/${i.operation.id}`} />
            <AgendaSection title="PRÓXIMOS 7 DÍAS" items={list.upcoming} detailHref={(i) => `/admin/operaciones/${i.operation.id}`} />
          </div>
        )}
      </section>
    </div>
  );
}

function Kpi({
  label,
  value,
  hint,
  danger = false,
}: {
  label: string;
  value: MoneyByCurrency;
  hint?: React.ReactNode;
  danger?: boolean;
}) {
  return (
    <div className="bg-surface p-4 lg:p-5">
      <p className={cn("text-sm font-medium", danger ? "text-danger-text" : "text-fg-muted")}>{label}</p>
      <MoneyPair
        value={value}
        stacked
        className={cn("mt-1.5 font-display text-xl leading-tight font-semibold lg:text-2xl", danger ? "text-danger-text" : "text-ink")}
        usdClassName="text-base lg:text-lg"
      />
      {hint ? <p className="mt-1 text-xs text-fg-subtle">{hint}</p> : null}
    </div>
  );
}
