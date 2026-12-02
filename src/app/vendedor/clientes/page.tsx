"use client";

import { Banknote, ChevronRight, ShoppingBag, UserPlus } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { EmptyState, SearchInput } from "@/components/shared/bits";
import { MoneyPair } from "@/components/shared/money";
import { PageHeader } from "@/components/shared/portal-shell";
import { Button } from "@/components/ui/button";
import { formatDni } from "@/lib/codes";
import { hasAny } from "@/lib/money";
import { useDemoData, useToday } from "@/store/demo-store";
import { customerBalance, fullName, matchesQuery } from "@/store/selectors";
import { useUi } from "@/store/ui-store";

export default function SellerCustomersPage() {
  const data = useDemoData();
  const today = useToday();
  const openCustomerForm = useUi((s) => s.openCustomerForm);
  const openSale = useUi((s) => s.openSale);
  const openLoan = useUi((s) => s.openLoan);
  const [query, setQuery] = useState("");

  const rows = useMemo(
    () =>
      data.customers
        .filter((c) => matchesQuery(c, query))
        .map((customer) => ({ customer, balance: customerBalance(data, customer.id, today) }))
        .sort((a, b) => a.customer.firstName.localeCompare(b.customer.firstName, "es")),
    [data, query, today],
  );

  return (
    <div className="grid gap-5">
      <PageHeader title="Clientes" description="Buscá, cargá clientes nuevos y armá ventas o préstamos." />
      <div className="grid grid-cols-3 gap-2">
        <Button variant="outline" className="h-auto flex-col gap-1 py-3" onClick={openCustomerForm}>
          <UserPlus className="size-5" />
          <span className="text-sm">Cliente nuevo</span>
        </Button>
        <Button variant="outline" className="h-auto flex-col gap-1 py-3" onClick={() => openSale()}>
          <ShoppingBag className="size-5" />
          <span className="text-sm">Venta</span>
        </Button>
        <Button variant="outline" className="h-auto flex-col gap-1 py-3" onClick={() => openLoan()}>
          <Banknote className="size-5" />
          <span className="text-sm">Préstamo</span>
        </Button>
      </div>
      <SearchInput value={query} onChange={setQuery} large />
      {rows.length === 0 ? (
        <EmptyState title="No encontramos ese cliente" description="Revisá el nombre o el DNI, o cargalo como nuevo." />
      ) : (
        <ul className="grid gap-2">
          {rows.map(({ customer, balance }) => (
            <li key={customer.id}>
              <Link
                href={`/vendedor/clientes/${customer.id}`}
                className="flex items-center gap-3 rounded-2xl bg-surface p-4 shadow-card transition-shadow hover:shadow-lift"
              >
                <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-field font-display font-semibold text-ink">
                  {customer.firstName.charAt(0)}
                  {customer.lastName.charAt(0)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-ink">{fullName(customer)}</span>
                  <span className="num block text-sm text-fg-muted">DNI {formatDni(customer.dni)}</span>
                </span>
                <span className="text-right">
                  {hasAny(balance.outstanding) ? (
                    <>
                      <span className="block text-xs text-fg-subtle">Debe</span>
                      <MoneyPair value={balance.outstanding} stacked className="text-[15px] font-semibold text-ink" />
                    </>
                  ) : (
                    <span className="text-sm text-fg-subtle">Al día</span>
                  )}
                  {hasAny(balance.overdue) ? <span className="block text-xs font-medium text-danger-text">Con atraso</span> : null}
                </span>
                <ChevronRight className="size-5 shrink-0 text-fg-faint" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
