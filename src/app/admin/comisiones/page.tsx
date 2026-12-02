"use client";

import { BadgePercent, Check, ShieldAlert } from "lucide-react";
import { useMemo, useState } from "react";
import { EmptyState } from "@/components/shared/bits";
import { CommissionCard } from "@/components/shared/commission-card";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Segmented } from "@/components/shared/form-drawer";
import { MoneyPair } from "@/components/shared/money";
import { PageHeader } from "@/components/shared/portal-shell";
import { Button } from "@/components/ui/button";
import { handleResult } from "@/lib/feedback";
import { formatMoney } from "@/lib/money";
import { demoActions, useDemoData } from "@/store/demo-store";
import { commissionRows, commissionTotals, sellers, type CommissionRow } from "@/store/selectors";
import type { CommissionStatus } from "@/types/domain";

export default function CommissionsPage() {
  const data = useDemoData();
  const [status, setStatus] = useState<CommissionStatus>("pending");
  const [sellerId, setSellerId] = useState<string>("all");
  const [overriding, setOverriding] = useState<CommissionRow | null>(null);
  const rows = useMemo(() => commissionRows(data), [data]);
  const filtered = rows.filter(
    (row) => row.commission.status === status && (sellerId === "all" || row.commission.sellerId === sellerId),
  );

  return (
    <div className="grid gap-5">
      <PageHeader
        title="Comisiones"
        description="La Cuota 1 es del vendedor, pero se habilita recién cuando está pagada y la plata ya te la rindieron."
      />

      <div className="grid grid-cols-3 gap-px overflow-hidden rounded-2xl bg-hairline shadow-card">
        {(
          [
            ["pending", "Pendientes"],
            ["eligible", "Habilitadas"],
            ["paid", "Liquidadas"],
          ] as const
        ).map(([key, label]) => (
          <div key={key} className="bg-surface p-3.5">
            <p className="text-xs font-medium text-fg-muted">{label}</p>
            <MoneyPair value={commissionTotals(rows, key)} stacked className="mt-1 text-[15px] font-semibold text-ink sm:text-lg" />
          </div>
        ))}
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        <Segmented<CommissionStatus>
          ariaLabel="Estado"
          value={status}
          onChange={setStatus}
          options={[
            { value: "pending", label: "Pendientes" },
            { value: "eligible", label: "Habilitadas" },
            { value: "paid", label: "Liquidadas" },
          ]}
        />
        <Segmented<string>
          ariaLabel="Vendedor"
          value={sellerId}
          onChange={setSellerId}
          options={[{ value: "all", label: "Todos" }, ...sellers(data).map((s) => ({ value: s.id, label: s.firstName }))]}
        />
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={BadgePercent} title="No hay comisiones en este estado" />
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {filtered.map((row) => (
            <CommissionCard
              key={row.commission.id}
              row={row}
              showSeller
              actions={
                row.commission.status === "eligible" ? (
                  <Button
                    variant="success"
                    size="lg"
                    className="w-full"
                    onClick={() => handleResult(demoActions.payCommission({ commissionId: row.commission.id }), null)}
                  >
                    <Check /> Liquidar comisión
                  </Button>
                ) : row.commission.status === "pending" ? (
                  <Button variant="outline" className="w-full" onClick={() => setOverriding(row)}>
                    <ShieldAlert /> Habilitar manualmente (excepción)
                  </Button>
                ) : null
              }
            />
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={Boolean(overriding)}
        onOpenChange={(open) => (open ? null : setOverriding(null))}
        title="¿Habilitar esta comisión antes de tiempo?"
        description={
          overriding
            ? `${overriding.seller?.firstName} cobraría ${formatMoney(overriding.commission.amountCents, overriding.commission.currency)} aunque la Cuota 1 no esté pagada y rendida. Queda registrado el motivo.`
            : undefined
        }
        confirmLabel="Habilitar igual"
        reasonLabel="Motivo (obligatorio)"
        reasonPlaceholder="Ej.: el cliente pagó en el local y lo vi yo"
        onConfirm={(reason) =>
          overriding
            ? handleResult(
                demoActions.overrideCommission({ commissionId: overriding.commission.id, reason }),
                null,
              )
            : false
        }
      />
    </div>
  );
}
