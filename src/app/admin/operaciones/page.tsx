"use client";

import { FileSearch } from "lucide-react";
import { useMemo, useState } from "react";
import { Money } from "@/components/money/money";
import { EmptyState, PageHeader, Panel, Row } from "@/components/shared/bits";
import { Segmented } from "@/components/shared/fields";
import { OperationRing, OperationStatusPill } from "@/components/views/operation-views";
import { SearchBox } from "@/components/views/people-views";
import { useDemoData, useToday } from "@/store/demo-store";
import { fullName, matchesQuery, operationRows } from "@/store/selectors";

type Filter = "active" | "pending" | "done";

export default function OwnerOperationsPage() {
  const data = useDemoData();
  const today = useToday();
  const [filter, setFilter] = useState<Filter>("active");
  const [query, setQuery] = useState("");

  const rows = useMemo(
    () =>
      operationRows(data, today)
        .filter((row) =>
          filter === "active"
            ? row.operation.status === "active"
            : filter === "pending"
              ? row.operation.status === "pending_approval"
              : row.operation.status === "completed" || row.operation.status === "rejected" || row.operation.status === "cancelled",
        )
        .filter((row) => matchesQuery(row.customer, query))
        .sort((a, b) => b.summary.overdueCents - a.summary.overdueCents),
    [data, today, filter, query],
  );

  return (
    <>
      <PageHeader title="Ventas y préstamos" subtitle="Todo lo que vendiste en cuotas y los préstamos." backHref="/admin" />
      <Segmented
        ariaLabel="Qué ventas y préstamos ver"
        value={filter}
        onChange={setFilter}
        options={[
          { value: "active", label: "Activos" },
          { value: "pending", label: "Por aprobar" },
          { value: "done", label: "Terminados" },
        ]}
      />
      <div className="mt-3">
        <SearchBox value={query} onChange={setQuery} placeholder="Buscar por cliente o DNI" />
      </div>
      {rows.length === 0 ? (
        <EmptyState icon={FileSearch} title="No hay ventas ni préstamos acá" className="mt-4">
          {query ? "Revisá cómo está escrito el nombre o probá en otra pestaña." : "Cuando haya, aparecen en esta lista."}
        </EmptyState>
      ) : (
        <Panel className="mt-4">
          {rows.map((row) => (
            <Row
              key={row.operation.id}
              href={`/admin/operaciones/${row.operation.id}`}
              leading={<OperationRing row={row} size={48} />}
              title={fullName(row.customer)}
              subtitle={
                <>
                  {row.operation.itemName}
                  <span className="mt-1 block">
                    <OperationStatusPill row={row} />
                  </span>
                </>
              }
              right={
                row.operation.status === "active" ? (
                  <Money cents={row.summary.outstandingCents} currency={row.operation.currency} className="text-base font-semibold text-fg" />
                ) : null
              }
            />
          ))}
        </Panel>
      )}
    </>
  );
}
