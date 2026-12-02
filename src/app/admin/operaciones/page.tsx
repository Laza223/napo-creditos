"use client";

import { ChevronRight, ReceiptText } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { NewOperationButton } from "@/components/admin/new-operation-button";
import { EmptyState, SearchInput } from "@/components/shared/bits";
import { Segmented } from "@/components/shared/form-drawer";
import { InstallmentsBar } from "@/components/shared/installment-table";
import { Money } from "@/components/shared/money";
import { PageHeader } from "@/components/shared/portal-shell";
import { OperationStatusPill } from "@/components/shared/status-badge";
import { useDemoData, useToday } from "@/store/demo-store";
import { fullName, matchesQuery, operationRows, sellers } from "@/store/selectors";
import type { OperationStatus, OperationType } from "@/types/domain";

type TypeFilter = "all" | OperationType;
type StatusFilter = "all" | OperationStatus;

export default function OperationsPage() {
  const data = useDemoData();
  const today = useToday();
  const [type, setType] = useState<TypeFilter>("all");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [sellerId, setSellerId] = useState("all");
  const [query, setQuery] = useState("");

  const rows = useMemo(
    () =>
      operationRows(data, today).filter(
        (row) =>
          (type === "all" || row.operation.type === type) &&
          (status === "all" || row.operation.status === status || (status === "cancelled" && row.operation.status === "rejected")) &&
          (sellerId === "all" || row.operation.sellerId === sellerId) &&
          matchesQuery(row.customer, query),
      ),
    [data, today, type, status, sellerId, query],
  );

  return (
    <div className="grid gap-5">
      <PageHeader title="Operaciones" description="Ventas financiadas y préstamos en efectivo." actions={<NewOperationButton />} />
      <SearchInput value={query} onChange={setQuery} />
      <div className="grid gap-2 lg:grid-cols-3">
        <Segmented<TypeFilter>
          ariaLabel="Tipo"
          value={type}
          onChange={setType}
          options={[
            { value: "all", label: "Todas" },
            { value: "sale", label: "Ventas" },
            { value: "loan", label: "Préstamos" },
          ]}
        />
        <div className="overflow-x-auto no-scrollbar">
          <div className="min-w-[420px]">
            <Segmented<StatusFilter>
              ariaLabel="Estado"
              value={status}
              onChange={setStatus}
              options={[
                { value: "all", label: "Todas" },
                { value: "active", label: "Activas" },
                { value: "pending_approval", label: "Pendientes" },
                { value: "completed", label: "Saldadas" },
                { value: "cancelled", label: "Canceladas" },
              ]}
            />
          </div>
        </div>
        <Segmented<string>
          ariaLabel="Vendedor"
          value={sellerId}
          onChange={setSellerId}
          options={[{ value: "all", label: "Todos" }, ...sellers(data).map((s) => ({ value: s.id, label: s.firstName }))]}
        />
      </div>

      {rows.length === 0 ? (
        <EmptyState icon={ReceiptText} title="No hay operaciones con esos filtros" />
      ) : (
        <ul className="grid gap-2.5">
          {rows.map(({ operation, customer, seller, summary, installments }) => (
            <li key={operation.id}>
              <Link
                href={`/admin/operaciones/${operation.id}`}
                className="flex items-center gap-4 rounded-2xl bg-surface p-4 shadow-card transition-shadow hover:shadow-lift"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-ink">{fullName(customer)}</p>
                    <OperationStatusPill status={operation.status} />
                  </div>
                  <p className="truncate text-sm text-fg-muted">
                    <span className="num">{operation.code}</span> · {operation.type === "sale" ? "Venta" : "Préstamo"} ·{" "}
                    {operation.itemName}
                    {seller ? ` · ${seller.firstName}` : ""}
                  </p>
                  {operation.status === "active" || operation.status === "completed" ? (
                    <InstallmentsBar installments={installments} className="mt-2.5 max-w-md" />
                  ) : null}
                </div>
                <div className="text-right">
                  <p className="text-xs text-fg-subtle">{operation.status === "completed" ? "Total" : "Falta"}</p>
                  <Money
                    cents={operation.status === "completed" || operation.status === "pending_approval" ? operation.totalCents : summary.outstandingCents}
                    currency={operation.currency}
                    className="font-display text-lg font-semibold text-ink"
                  />
                  <p className="num text-xs text-fg-subtle">
                    {summary.paidCount}/{summary.totalCount} cuotas
                  </p>
                </div>
                <ChevronRight className="size-5 shrink-0 text-fg-faint" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
