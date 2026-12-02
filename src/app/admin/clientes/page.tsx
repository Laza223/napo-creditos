"use client";

import { ChevronRight, UserPlus } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { EmptyState, SearchInput } from "@/components/shared/bits";
import { MoneyPair } from "@/components/shared/money";
import { PageHeader } from "@/components/shared/portal-shell";
import { Pill } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { formatDni } from "@/lib/codes";
import { hasAny } from "@/lib/money";
import { useDemoData, useToday } from "@/store/demo-store";
import { customerBalance, fullName, matchesQuery } from "@/store/selectors";
import { useUi } from "@/store/ui-store";

export default function OwnerCustomersPage() {
  const data = useDemoData();
  const today = useToday();
  const openCustomerForm = useUi((s) => s.openCustomerForm);
  const [query, setQuery] = useState("");
  const rows = useMemo(
    () =>
      data.customers
        .filter((c) => matchesQuery(c, query))
        .map((customer) => ({ customer, balance: customerBalance(data, customer.id, today) }))
        .sort((a, b) => a.customer.lastName.localeCompare(b.customer.lastName, "es")),
    [data, query, today],
  );

  return (
    <div className="grid gap-5">
      <PageHeader
        title="Clientes"
        description="Cuenta corriente, código de acceso y operaciones de cada cliente."
        actions={
          <Button onClick={openCustomerForm}>
            <UserPlus /> Cliente nuevo
          </Button>
        }
      />
      <SearchInput value={query} onChange={setQuery} />
      {rows.length === 0 ? (
        <EmptyState title="No encontramos ese cliente" />
      ) : (
        <ul className="divide-y divide-hairline overflow-hidden rounded-2xl bg-surface shadow-card">
          {rows.map(({ customer, balance }) => (
            <li key={customer.id}>
              <Link href={`/admin/clientes/${customer.id}`} className="flex items-center gap-3 px-4 py-3.5 hover:bg-field">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-field font-display text-sm font-semibold text-ink">
                  {customer.firstName.charAt(0)}
                  {customer.lastName.charAt(0)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-ink">{fullName(customer)}</span>
                  <span className="num block text-sm text-fg-muted">
                    DNI {formatDni(customer.dni)} · {balance.activeCount} activas
                  </span>
                </span>
                <span className="flex flex-col items-end gap-1">
                  {hasAny(balance.outstanding) ? (
                    <MoneyPair value={balance.outstanding} stacked className="text-right text-[15px] font-semibold text-ink" />
                  ) : (
                    <span className="text-sm text-fg-subtle">Sin deuda</span>
                  )}
                  {hasAny(balance.overdue) ? <Pill tone="danger">Con atraso</Pill> : null}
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
