"use client";

import { Check, FileQuestion, X } from "lucide-react";
import { useState } from "react";
import { DecisionButtons } from "@/components/actions/decision-buttons";
import { Money } from "@/components/money/money";
import { EmptyState, KeyValue, Notice, PageHeader, Section } from "@/components/shared/bits";
import { Field, TextInput } from "@/components/shared/fields";
import { Button } from "@/components/ui/button";
import { CommissionCard } from "@/components/views/commission-card";
import {
  CertificateNotice,
  InstallmentList,
  OperationRing,
  OperationStatusPill,
  PaymentList,
} from "@/components/views/operation-views";
import { FREQUENCY_PLURAL } from "@/lib/business-rules";
import { formatDayLong, isoToDayKey } from "@/lib/dates";
import { handleResult, toastWithUndo } from "@/lib/feedback";
import { formatMoney } from "@/lib/money";
import { demoActions, useDemoData, useOwnerName, useSession, useToday } from "@/store/demo-store";
import { commissionRows, fullName, operationProfitCents, operationRow, owedNowCents } from "@/store/selectors";
import { ui } from "@/store/ui-store";

export function OperationDetailView({ base, operationId }: { base: "/admin" | "/vendedor"; operationId: string }) {
  const data = useDemoData();
  const today = useToday();
  const session = useSession();
  const ownerName = useOwnerName();
  const isOwner = session?.role === "owner";
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const operation = data.operations.find((o) => o.id === operationId);

  if (!operation) {
    return (
      <>
        <PageHeader title="Detalle" backHref={`${base}/clientes`} />
        <EmptyState icon={FileQuestion} title="No encontramos ese crédito">
          Puede que se haya borrado al reiniciar la demo. Buscalo desde la ficha del cliente.
        </EmptyState>
      </>
    );
  }

  const row = operationRow(data, operation, today);
  const { customer, seller, summary } = row;
  // Un vendedor solo ve su propia comisión, nunca la de un compañero.
  const commission = commissionRows(data).find(
    (c) => c.commission.operationId === operation.id && (isOwner || c.commission.sellerId === session?.userId),
  );
  const pending = operation.status === "pending_approval";
  const closed = operation.status === "rejected" || operation.status === "cancelled";
  const collectible = operation.status === "active" && summary.outstandingCents > 0;
  const firstName = customer?.firstName ?? "el cliente";

  return (
    <>
      <PageHeader
        title={operation.itemName}
        subtitle={
          <>
            {fullName(customer)} · <span className="font-mono">{operation.code}</span>
          </>
        }
        backHref={`${base}/clientes/${operation.customerId}`}
      />

      <div className="flex items-center gap-4 rounded-2xl border border-hairline bg-surface p-4">
        <OperationRing row={row} size={104} />
        <div className="min-w-0">
          <p className="text-[0.9375rem] text-fg-muted">
            {operation.status === "completed" ? "Pagó en total" : pending ? "Va a devolver" : closed ? "Iba a devolver" : "Le falta pagar"}
          </p>
          <Money
            cents={operation.status === "completed" || pending || closed ? operation.totalCents : summary.outstandingCents}
            currency={operation.currency}
            className="block text-[2rem] leading-tight font-bold text-fg"
          />
          <p className="mb-2 text-[0.875rem] text-fg-muted">
            {closed
              ? `En ${summary.totalCount} cuotas ${FREQUENCY_PLURAL[operation.frequency]}`
              : `${summary.paidCount} de ${summary.totalCount} cuotas ${FREQUENCY_PLURAL[operation.frequency]} pagas`}
          </p>
          <OperationStatusPill row={row} />
        </div>
      </div>

      {collectible ? (
        <Button size="lg" block className="mt-3" onClick={() => ui.show("payment", operation.id)}>
          Cobrar {formatMoney(owedNowCents(row), operation.currency)} a {firstName}
        </Button>
      ) : null}

      {pending ? (
        isOwner ? (
          <div className="mt-3 flex flex-col gap-2">
            <Notice tone="warning" title={`${seller?.firstName ?? "Un vendedor"} pide este préstamo`}>
              Le das {formatMoney(operation.principalCents, operation.currency)} a {firstName} y devuelve{" "}
              {formatMoney(operation.totalCents, operation.currency)}. Si lo aprobás, las cuotas corren desde hoy.
            </Notice>
            {rejecting ? (
              <>
                <Field label="¿Por qué lo rechazás?" hint={`Lo va a ver ${seller?.firstName ?? "el vendedor"}.`}>
                  {({ id, describedBy }) => (
                    <TextInput id={id} aria-describedby={describedBy} value={reason} onChange={(event) => setReason(event.target.value)} autoComplete="off" />
                  )}
                </Field>
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="ghost" onClick={() => setRejecting(false)}>
                    Cancelar
                  </Button>
                  <Button
                    variant="danger-solid"
                    onClick={() => {
                      const result = demoActions.rejectLoan({ operationId: operation.id, reason: reason.trim() || "Sin motivo cargado." });
                      if (handleResult(result, null)) toastWithUndo(`Rechazaste el préstamo de ${firstName}`);
                    }}
                  >
                    Rechazar
                  </Button>
                </div>
              </>
            ) : (
              <DecisionButtons
                className="mt-2"
                options={[
                  { label: "Rechazar", icon: X, tone: "no", onClick: () => setRejecting(true) },
                  {
                    label: "Aprobar",
                    icon: Check,
                    tone: "yes",
                    onClick: () => {
                      const result = demoActions.approveLoan({ operationId: operation.id });
                      if (handleResult(result, null)) toastWithUndo(`Aprobaste el préstamo de ${firstName}`);
                    },
                  },
                ]}
              />
            )}
          </div>
        ) : (
          <Notice tone="warning" className="mt-3" title={`Esperando que ${ownerName} apruebe`}>
            Hasta que lo apruebe no se entrega la plata ni se cobra nada.
            {operation.commissionCents ? ` Si lo aprueba, tu comisión es ${formatMoney(operation.commissionCents, operation.currency)}.` : ""}
          </Notice>
        )
      ) : null}

      {operation.status === "rejected" ? (
        <Notice tone="danger" className="mt-3" title={`${ownerName} rechazó este préstamo`}>
          {operation.rejectedReason ?? "Sin motivo cargado."}
        </Notice>
      ) : null}

      <div className="mt-3">
        <CertificateNotice operationId={operation.id} />
      </div>

      {closed ? null : (
        <Section title="Cuotas">
          <InstallmentList row={row} />
        </Section>
      )}

      {pending || operation.status === "rejected" ? null : (
        <Section title="Pagos">
          <PaymentList operationId={operation.id} />
        </Section>
      )}

      {commission ? (
        <Section title={isOwner ? "Comisión del vendedor" : "Tu comisión"}>
          <CommissionCard row={commission} owner={isOwner} showSeller={isOwner} />
        </Section>
      ) : null}

      <Section title="Detalle">
        <dl className="divide-y divide-hairline rounded-2xl border border-hairline bg-surface px-4">
          <KeyValue label="Fecha">{formatDayLong(isoToDayKey(operation.createdAt), { withYear: true, weekday: false })}</KeyValue>
          {operation.itemIdentifier ? (
            <KeyValue label={operation.itemIdentifierLabel ?? "Dato"}>
              <span className="font-mono">{operation.itemIdentifier}</span>
            </KeyValue>
          ) : null}
          {operation.type === "loan" ? (
            <KeyValue label="Plata entregada">
              <Money cents={operation.principalCents} currency={operation.currency} />
            </KeyValue>
          ) : null}
          {operation.downPaymentCents > 0 ? (
            <KeyValue label="Entrega inicial">
              <Money cents={operation.downPaymentCents} currency={operation.currency} />
            </KeyValue>
          ) : null}
          <KeyValue label="Total a pagar">
            <Money cents={operation.totalCents} currency={operation.currency} />
          </KeyValue>
          <KeyValue label="Vendedor">{seller ? fullName(seller) : `Directo (${ownerName})`}</KeyValue>
          {isOwner ? (
            <KeyValue label="Ganancia">
              <Money cents={operationProfitCents(operation)} currency={operation.currency} />
            </KeyValue>
          ) : null}
        </dl>
      </Section>
    </>
  );
}
