"use client";

import { CircleCheck } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { MoneyStack } from "@/components/money/money";
import { Initials, Notice, Panel, Row, Section, StatusPill } from "@/components/shared/bits";
import { Button } from "@/components/ui/button";
import { AgendaList } from "@/components/views/operation-views";
import { LoanRequestCard, TransferCard } from "@/components/views/owner-inbox";
import { formatDayLong } from "@/lib/dates";
import { formatByCurrency } from "@/lib/money";
import { useCurrentMember, useDemoData, useToday } from "@/store/demo-store";
import { agenda, estimatedProfit, fullName, moneyInHandByCollector, ownerCatalog, ownerInbox, ownerKpis } from "@/store/selectors";
import { ui } from "@/store/ui-store";

/** Inicio del dueño: las cinco preguntas de la mañana, en orden de urgencia. */
export default function OwnerHomePage() {
  const data = useDemoData();
  const today = useToday();
  const me = useCurrentMember();

  const inHand = useMemo(() => moneyInHandByCollector(data), [data]);
  const inbox = useMemo(() => ownerInbox(data, today), [data, today]);
  const overdue = useMemo(() => agenda(data, today).overdue, [data, today]);
  const kpis = useMemo(() => ownerKpis(data, today), [data, today]);
  const profit = useMemo(() => estimatedProfit(data), [data]);
  const catalog = useMemo(() => ownerCatalog(data).filter((item) => item.product.active), [data]);

  return (
    <>
      <h1 className="text-2xl leading-tight font-semibold text-fg">Hola, {me?.firstName}</h1>
      <p className="mt-1 text-[0.9375rem] text-fg-muted first-letter:uppercase">{formatDayLong(today)}</p>

      <Section title="Plata que tienen tus cobradores" className="mt-5">
        {inHand.length === 0 ? (
          <Notice tone="success" icon={CircleCheck} title="Todo rendido">
            Ningún cobrador tiene plata tuya en la mano.
          </Notice>
        ) : (
          <div className="flex flex-col gap-3">
            {inHand.map((row) => {
              const name = row.collector?.firstName ?? "Cobrador";
              return (
                <div key={row.collectorId} className="rounded-2xl border border-hairline bg-surface p-4">
                  <div className="flex items-start gap-3">
                    <Initials name={fullName(row.collector)} />
                    <div className="min-w-0 flex-1">
                      <p className="text-base font-semibold text-fg">{fullName(row.collector)}</p>
                      <p className="text-[0.875rem] text-fg-muted">
                        {row.payments.length === 1 ? "1 cobro sin rendir" : `${row.payments.length} cobros sin rendir`}
                      </p>
                    </div>
                    <MoneyStack value={row.total} className="items-end" rowClassName="text-[1.625rem] leading-tight font-bold text-fg" />
                  </div>
                  <Button block className="mt-3" onClick={() => ui.show("handover", row.collectorId)}>
                    Recibir plata de {name}
                  </Button>
                </div>
              );
            })}
          </div>
        )}
      </Section>

      <Section title={inbox.count === 0 ? "Para revisar" : inbox.count === 1 ? "Tenés 1 pendiente de confirmar" : `Tenés ${inbox.count} pendientes de confirmar`}>
        {inbox.count === 0 ? (
          <Notice tone="success" icon={CircleCheck} title="No tenés nada para revisar">
            No hay transferencias por confirmar ni préstamos por aprobar.
          </Notice>
        ) : (
          <div className="flex flex-col gap-3">
            {inbox.transfers.map((context) => (
              <TransferCard key={context.payment.id} context={context} />
            ))}
            {inbox.loans.map((row) => (
              <LoanRequestCard key={row.operation.id} row={row} />
            ))}
          </div>
        )}
      </Section>

      <Section
        title={overdue.length === 0 ? "Cuotas vencidas" : `Cuotas vencidas · ${overdue.length}`}
        action={
          <Link href="/admin/operaciones" className="flex h-12 items-center text-[0.9375rem] font-semibold text-fg underline">
            Ver todos los créditos
          </Link>
        }
      >
        {overdue.length === 0 ? (
          <Notice tone="success" icon={CircleCheck} title="Nadie está atrasado">
            Todas las cuotas que ya vencieron están pagas.
          </Notice>
        ) : (
          <>
            <AgendaList items={overdue} showSeller />
            <p className="mt-2 text-[0.875rem] text-fg-muted">Tocá un nombre para cobrarle o el ícono de WhatsApp para mandarle recordatorio.</p>
          </>
        )}
      </Section>

      <Section
        title="Stock"
        action={
          <Link href="/admin/stock" className="flex h-12 items-center text-[0.9375rem] font-semibold text-fg underline">
            Administrar
          </Link>
        }
      >
        <Panel>
          {catalog.map(({ product }) => (
            <Row
              key={product.id}
              title={product.name}
              onClick={() => ui.show("product", { id: product.id })}
              right={
                <StatusPill tone={product.stock < 1 ? "danger" : product.stock === 1 ? "warning" : "neutral"} icon={null}>
                  {product.stock < 1 ? "Sin stock" : product.stock === 1 ? "Queda 1" : `${product.stock} unidades`}
                </StatusPill>
              }
            />
          ))}
        </Panel>
      </Section>

      <Section title="Tus números">
        <dl className="divide-y divide-hairline rounded-2xl border border-hairline bg-surface px-4">
          {[
            { label: "Te deben en total", hint: "Todas las cuotas que faltan cobrar", value: kpis.capitalOnStreet },
            { label: "Plata atrasada", hint: kpis.overdue.count === 1 ? "1 cuota atrasada" : `${kpis.overdue.count} cuotas atrasadas`, value: kpis.overdue.amount },
            { label: "Cobrado hoy", hint: "Entre todos los cobradores", value: kpis.collectedToday },
            { label: "Cobrado esta semana", hint: "Desde el lunes", value: kpis.collectedWeek },
            { label: "Ganancia si se cobra todo", hint: "De las ventas y préstamos activos", value: profit },
          ].map((item) => (
            <div key={item.label} className="flex items-start justify-between gap-4 py-3">
              <dt className="min-w-0">
                <span className="block text-base font-semibold text-fg">{item.label}</span>
                <span className="block text-[0.875rem] leading-snug text-fg-muted">{item.hint}</span>
              </dt>
              <dd className="num shrink-0 text-right text-base font-bold text-fg">
                {formatByCurrency(item.value)
                  .split(" y ")
                  .map((part) => (
                    <span key={part} className="block">
                      {part}
                    </span>
                  ))}
              </dd>
            </div>
          ))}
        </dl>
      </Section>
    </>
  );
}
