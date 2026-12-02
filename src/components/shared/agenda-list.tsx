"use client";

import { HandCoins } from "lucide-react";
import Link from "next/link";
import { EmptyState, WhatsAppButton } from "@/components/shared/bits";
import { Money } from "@/components/shared/money";
import { InstallmentStatusPill } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { installmentLabel, remainingCents } from "@/lib/business-rules";
import { dueLabel } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { reminderMessage, whatsappUrl } from "@/lib/whatsapp";
import { useBrand, useToday } from "@/store/demo-store";
import { fullName, type AgendaItem } from "@/store/selectors";
import { useUi } from "@/store/ui-store";

/** Fila de agenda: a quién cobrar, cuánto y por qué, con Cobrar + WhatsApp en 1 toque. */
export function AgendaRow({ item, detailHref }: { item: AgendaItem; detailHref?: string }) {
  const brand = useBrand();
  const today = useToday();
  const openPayment = useUi((s) => s.openPayment);
  const { operation, customer, installment, summary } = item;
  const owed = item.kind === "upcoming" ? remainingCents(installment) : summary.dueNowCents;
  const reminder = customer
    ? whatsappUrl(
        customer.phone,
        reminderMessage({
          brand,
          customerFirstName: customer.firstName,
          itemName: operation.itemName,
          installmentNumber: installment.number,
          amountCents: owed,
          currency: operation.currency,
          dueDate: installment.dueDate,
          today,
        }),
        brand,
      )
    : "";

  return (
    <li className="rounded-2xl bg-surface p-4 shadow-card">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          {detailHref ? (
            <Link href={detailHref} className="font-display text-[17px] font-semibold text-ink hover:underline">
              {fullName(customer)}
            </Link>
          ) : (
            <p className="font-display text-[17px] font-semibold text-ink">{fullName(customer)}</p>
          )}
          <p className="truncate text-sm text-fg-muted">{operation.itemName}</p>
        </div>
        <InstallmentStatusPill status={item.status} />
      </div>
      <div className="mt-3 flex items-end justify-between gap-3">
        <div>
          <p className={cn("text-sm", item.kind === "overdue" ? "font-medium text-danger-text" : "text-fg-muted")}>
            {installmentLabel(installment.number)} · {dueLabel(installment.dueDate, today)}
          </p>
          <Money cents={owed} currency={operation.currency} className="font-display text-2xl font-semibold text-ink" />
          {summary.overdueCount > 1 ? (
            <p className="text-xs text-danger-text">{summary.overdueCount} cuotas atrasadas</p>
          ) : null}
        </div>
        <div className="flex shrink-0 gap-2">
          <WhatsAppButton url={reminder} iconOnly />
          <Button size="lg" onClick={() => openPayment(operation.id)}>
            <HandCoins /> Cobrar
          </Button>
        </div>
      </div>
    </li>
  );
}

export function AgendaSection({
  title,
  items,
  detailHref,
  tone = "neutral",
}: {
  title: string;
  items: AgendaItem[];
  detailHref?: (item: AgendaItem) => string;
  tone?: "danger" | "neutral";
}) {
  if (items.length === 0) return null;
  return (
    <section className="grid gap-2.5">
      <h3 className={cn("flex items-center gap-2 text-sm font-semibold tracking-wide", tone === "danger" ? "text-danger-text" : "text-fg-muted")}>
        {title}
        <span className="num rounded-full bg-field px-2 py-0.5 text-xs text-fg-muted">{items.length}</span>
      </h3>
      <ul className="grid gap-2.5 lg:grid-cols-2">
        {items.map((item) => (
          <AgendaRow key={item.operation.id} item={item} detailHref={detailHref?.(item)} />
        ))}
      </ul>
    </section>
  );
}

export function AgendaEmpty({ query }: { query: string }) {
  return (
    <EmptyState
      title={query ? "No encontramos cobros con esa búsqueda" : "No hay cobros pendientes para hoy"}
      description={query ? "Probá con otro nombre o DNI." : "Cuando venza una cuota aparece acá."}
    />
  );
}
