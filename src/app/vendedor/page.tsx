"use client";

import { ArrowRight, BadgeCheck } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { AgendaEmpty, AgendaSection } from "@/components/shared/agenda-list";
import { SearchInput } from "@/components/shared/bits";
import { Money } from "@/components/shared/money";
import { PageHeader } from "@/components/shared/portal-shell";
import { useCurrentMember, useDemoData, useToday } from "@/store/demo-store";
import { agenda, commissionRows, moneyInHandByCollector } from "@/store/selectors";

export default function SellerHomePage() {
  const member = useCurrentMember();
  const data = useDemoData();
  const today = useToday();
  const [query, setQuery] = useState("");

  const hand = useMemo(
    () => moneyInHandByCollector(data).find((row) => row.collectorId === member?.id),
    [data, member?.id],
  );
  const eligible = useMemo(
    () => commissionRows(data).filter((r) => r.commission.sellerId === member?.id && r.commission.status === "eligible"),
    [data, member?.id],
  );
  const list = useMemo(() => agenda(data, today, { sellerId: member?.id, query }), [data, today, member?.id, query]);
  const empty = list.overdue.length + list.today.length + list.upcoming.length === 0;

  return (
    <div className="grid gap-6">
      <PageHeader title={`Hola, ${member?.firstName ?? ""}`} description="Tus cobros de hoy y los atrasados." />

      <Link
        href="/vendedor/caja"
        className="group relative block overflow-hidden rounded-2xl bg-ink p-5 text-on-ink shadow-lift"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-white/70">Tu plata en mano sin rendir</p>
            <div className="mt-2 grid gap-0.5">
              <Money cents={hand?.total.ARS ?? 0} currency="ARS" className="font-display text-[34px] leading-tight font-semibold" />
              {hand && hand.total.USD > 0 ? (
                <Money cents={hand.total.USD} currency="USD" className="font-display text-2xl font-semibold text-white/90" />
              ) : null}
            </div>
            <p className="mt-2 text-sm text-white/60">
              {hand ? `${hand.payments.length} cobros · entregáselos a Napo para rendir` : "Estás al día con la rendición"}
            </p>
          </div>
          <span className="mt-1 h-3 w-3 shrink-0 rounded-full bg-warning shadow-[0_0_0_4px_rgb(245_158_11/0.25)]" aria-hidden />
        </div>
        <div className="mt-4 flex items-center justify-between border-t border-white/15 pt-3">
          <span className="flex items-center gap-2 text-sm">
            <BadgeCheck className="size-4 text-warning" />
            {eligible.length
              ? `${eligible.length} ${eligible.length === 1 ? "comisión habilitada" : "comisiones habilitadas"}`
              : "Sin comisiones habilitadas todavía"}
          </span>
          <ArrowRight className="size-4 text-white/60 transition-transform group-hover:translate-x-0.5" />
        </div>
      </Link>

      <SearchInput value={query} onChange={setQuery} placeholder="Buscar por nombre o DNI" large />

      {empty ? (
        <AgendaEmpty query={query} />
      ) : (
        <div className="grid gap-6">
          <AgendaSection title="VENCIDOS" items={list.overdue} tone="danger" detailHref={(i) => `/vendedor/clientes/${i.operation.customerId}`} />
          <AgendaSection title="VENCEN HOY" items={list.today} detailHref={(i) => `/vendedor/clientes/${i.operation.customerId}`} />
          <AgendaSection title="PRÓXIMOS 7 DÍAS" items={list.upcoming} detailHref={(i) => `/vendedor/clientes/${i.operation.customerId}`} />
        </div>
      )}
    </div>
  );
}
