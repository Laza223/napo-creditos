"use client";

import { CalendarCheck, ChevronRight, Hourglass } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { MoneyStack } from "@/components/money/money";
import { EmptyState, Notice, Section, StatusPill } from "@/components/shared/bits";
import { AgendaList } from "@/components/views/operation-views";
import { SearchBox } from "@/components/views/people-views";
import { formatDayLong } from "@/lib/dates";
import { formatByCurrency, formatMoney, hasAny } from "@/lib/money";
import { useCurrentMember, useDemoData, useOwnerName, useToday } from "@/store/demo-store";
import { agenda, commissionTotals, fullName, moneyInHandByCollector, operationRows, sellerCommissions } from "@/store/selectors";

export default function SellerHomePage() {
  const data = useDemoData();
  const today = useToday();
  const me = useCurrentMember();
  const ownerName = useOwnerName();
  const [query, setQuery] = useState("");
  const myId = me?.id ?? "";

  const inHand = useMemo(() => moneyInHandByCollector(data).find((row) => row.collectorId === myId), [data, myId]);
  const commissions = useMemo(() => sellerCommissions(data, myId), [data, myId]);
  const items = useMemo(() => agenda(data, today, { sellerId: myId, query }), [data, today, myId, query]);
  const waiting = useMemo(
    () => operationRows(data, today).filter((row) => row.operation.status === "pending_approval" && row.operation.sellerId === myId),
    [data, today, myId],
  );

  const eligible = commissionTotals(commissions, "eligible");
  const pending = commissionTotals(commissions, "pending");
  const firstPending = commissions.find((row) => row.commission.status === "pending");
  const empty = items.overdue.length + items.today.length + items.upcoming.length === 0;

  return (
    <>
      <h1 className="text-2xl leading-tight font-semibold text-fg">Hola, {me?.firstName}</h1>
      <p className="mt-1 text-[0.9375rem] text-fg-muted first-letter:uppercase">{formatDayLong(today)}</p>

      <div className="mt-5 overflow-hidden rounded-2xl border border-hairline bg-surface">
        <Link href="/vendedor/caja" className="flex items-center gap-3 px-4 py-4 hover:bg-field">
          <div className="min-w-0 flex-1">
            <p className="text-[0.9375rem] text-fg-muted">Plata en mano</p>
            <MoneyStack value={inHand?.total ?? { ARS: 0, USD: 0 }} className="mt-1" rowClassName="text-[2.25rem] leading-[1.1] font-bold text-fg" />
            {inHand ? (
              <StatusPill tone="warning" className="mt-2">
                Se la tenés que rendir a {ownerName}
              </StatusPill>
            ) : (
              <StatusPill tone="success" className="mt-2">
                No tenés nada para rendir
              </StatusPill>
            )}
          </div>
          <ChevronRight className="size-5 shrink-0 text-fg-faint" aria-hidden />
        </Link>
        <Link href="/vendedor/caja" className="flex items-center gap-3 border-t border-hairline px-4 py-4 hover:bg-field">
          <div className="min-w-0 flex-1">
            <p className="text-[0.9375rem] text-fg-muted">Tus comisiones</p>
            <dl className="mt-1.5 flex flex-col gap-1">
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-[0.9375rem] text-fg">Listas para cobrar</dt>
                <dd className="num text-lg leading-tight font-bold text-success-text">{formatByCurrency(eligible)}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-[0.9375rem] text-fg">Pendientes</dt>
                <dd className="num text-lg leading-tight font-bold text-fg">{formatByCurrency(pending)}</dd>
              </div>
            </dl>
            {firstPending && hasAny(pending) ? (
              <p className="mt-2 text-[0.875rem] leading-snug text-fg-muted">
                {fullName(firstPending.customer)}: {firstPending.evaluation.reason}
              </p>
            ) : null}
          </div>
          <ChevronRight className="size-5 shrink-0 text-fg-faint" aria-hidden />
        </Link>
      </div>

      {waiting.length > 0 ? (
        <div className="mt-3 flex flex-col gap-2">
          {waiting.map((row) => (
            <Link key={row.operation.id} href={`/vendedor/operaciones/${row.operation.id}`} className="block rounded-xl">
              <Notice tone="warning" icon={Hourglass} title={`Esperando que ${ownerName} apruebe`}>
                Préstamo de {formatMoney(row.operation.principalCents, row.operation.currency)} para {fullName(row.customer)}.
              </Notice>
            </Link>
          ))}
        </div>
      ) : null}

      <Section title="A quién cobrarle">
        <SearchBox value={query} onChange={setQuery} placeholder="Buscar cliente por nombre o DNI" />
        {empty ? (
          <EmptyState icon={CalendarCheck} title={query ? "No hay cobros con ese nombre o DNI" : "No tenés cobros esta semana"} className="mt-4">
            {query
              ? "Para cobrarle igual, tocá Cobrar abajo y buscalo entre todos los clientes."
              : "Cuando una cuota de tus clientes esté por vencer, aparece acá."}
          </EmptyState>
        ) : (
          <div className="mt-4 flex flex-col gap-5">
            {items.overdue.length > 0 ? (
              <div>
                <h3 className="mb-2 text-[0.9375rem] font-semibold text-danger-text">Vencidos · {items.overdue.length}</h3>
                <AgendaList items={items.overdue} />
              </div>
            ) : null}
            {items.today.length > 0 ? (
              <div>
                <h3 className="mb-2 text-[0.9375rem] font-semibold text-fg">Vencen hoy · {items.today.length}</h3>
                <AgendaList items={items.today} />
              </div>
            ) : null}
            {items.upcoming.length > 0 ? (
              <div>
                <h3 className="mb-2 text-[0.9375rem] font-semibold text-fg-muted">Próximos 7 días · {items.upcoming.length}</h3>
                <AgendaList items={items.upcoming} />
              </div>
            ) : null}
          </div>
        )}
      </Section>
    </>
  );
}
