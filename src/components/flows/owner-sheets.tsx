"use client";

import { Banknote, Check, HandCoins, Package, Search, ShoppingBag, UserPlus, Wallet } from "lucide-react";
import { useMemo, useState } from "react";
import { SlideToConfirm } from "@/components/actions/slide-to-confirm";
import { Money } from "@/components/money/money";
import { EmptyState, Notice, Panel, Row, StatusPill } from "@/components/shared/bits";
import { Field, TextArea, TextInput } from "@/components/shared/fields";
import { BottomSheet } from "@/components/shared/sheet";
import { useSheetValue } from "@/components/shared/use-sheet-value";
import { Button } from "@/components/ui/button";
import { installmentLabel } from "@/lib/business-rules";
import { newId } from "@/lib/codes";
import { dueLabel, formatDateTime } from "@/lib/dates";
import { handleResult } from "@/lib/feedback";
import { METHOD_SHORT } from "@/lib/labels";
import { CURRENCIES, formatByCurrency, formatMoney } from "@/lib/money";
import * as commands from "@/store/commands";
import type { CommandContext, DemoData } from "@/store/demo-data";
import { demoActions, useDemoData, useSession, useToday } from "@/store/demo-store";
import {
  customerById,
  fullName,
  latestCertificate,
  matchesQuery,
  moneyInHandByCollector,
  operationRows,
  owedNowCents,
  paymentContext,
  paymentTotal,
  teamMember,
} from "@/store/selectors";
import { ui, useUi } from "@/store/ui-store";
import type { CashHandover } from "@/types/domain";

/** Contexto de solo lectura para "ensayar" un comando y contar qué va a pasar antes de hacerlo. */
function previewContext(ownerId: string): CommandContext {
  return { now: new Date(), actor: { id: ownerId, role: "owner" }, newId, random: Math.random };
}

function commissionLines(changes: commands.CommissionChange[], data: DemoData): string[] {
  return changes.map((change) => {
    const seller = teamMember(data, change.sellerId)?.firstName ?? "el vendedor";
    const operation = data.operations.find((o) => o.id === change.operationId);
    const customer = operation ? fullName(customerById(data, operation.customerId)) : "";
    const amount = formatMoney(change.amountCents, change.currency);
    return change.to === "eligible"
      ? `Queda lista para pagar la comisión de ${seller}: ${amount} (${customer}).`
      : `La comisión de ${seller} por ${customer} (${amount}) queda pendiente de nuevo.`;
  });
}

// ---------------------------------------------------------------------------------------------
// Rendir caja
// ---------------------------------------------------------------------------------------------

export function HandoverSheet() {
  const { open, value, session } = useSheetValue(useUi((s) => s.handover));
  if (!value) return null;
  return <HandoverFlow key={session} collectorId={value} open={open} />;
}

function HandoverFlow({ collectorId, open }: { collectorId: string; open: boolean }) {
  const data = useDemoData();
  const session = useSession();
  const [done, setDone] = useState<{ handover: CashHandover; lines: string[]; received: string } | null>(null);
  const close = () => ui.hide("handover");

  const row = useMemo(() => moneyInHandByCollector(data).find((r) => r.collectorId === collectorId), [data, collectorId]);
  const collector = teamMember(data, collectorId);
  const name = collector?.firstName ?? "el cobrador";
  const preview = useMemo(() => {
    if (!session || !row) return [];
    const result = commands.handoverCash(data, { collectorId }, previewContext(session.userId));
    return result.ok ? commissionLines(result.commissionChanges, data) : [];
  }, [data, collectorId, session, row]);

  if (done) {
    return (
      <BottomSheet
        open={open}
        onOpenChange={(next) => !next && close()}
        title="Plata recibida"
        footer={
          <Button size="lg" block onClick={close}>
            Listo
          </Button>
        }
      >
        <div className="flex flex-col items-center pt-2 text-center">
          <span className="grid size-16 animate-rise place-items-center rounded-full bg-success text-on-success">
            <Check className="size-9" strokeWidth={2.75} aria-hidden />
          </span>
          <p className="mt-4 text-xl font-semibold text-fg">{name} quedó en $ 0</p>
          <p className="mt-1 text-[0.9375rem] text-fg-muted">Recibiste {done.received}.</p>
          <p className="mt-3 font-mono text-[0.9375rem] text-fg-muted">{done.handover.code}</p>
        </div>
        <div className="mt-6 flex flex-col gap-3">
          {done.lines.map((line) => (
            <Notice key={line} tone="success">
              {line}
            </Notice>
          ))}
          <Notice tone="neutral">
            Esta entrega queda guardada y no se puede cambiar. La encontrás en Caja, en Rendiciones.
          </Notice>
        </div>
      </BottomSheet>
    );
  }

  if (!row) {
    return (
      <BottomSheet open={open} onOpenChange={(next) => !next && close()} title={`Caja de ${name}`}>
        <EmptyState icon={Wallet} title={`${name} no tiene plata en mano`}>
          Cuando cobre en efectivo o le transfieran a su cuenta, aparece acá para que te la rinda.
        </EmptyState>
      </BottomSheet>
    );
  }

  const received = formatByCurrency(row.total);
  return (
    <BottomSheet
      open={open}
      onOpenChange={(next) => !next && close()}
      title={`Recibir plata de ${name}`}
      description="Confirmá solo cuando ya tengas la plata en la mano o en tu cuenta."
      tall
      footer={
        <SlideToConfirm
          label={`Deslizá: recibí la plata de ${name}`}
          detail={received}
          onConfirm={() => {
            const result = demoActions.handoverCash({ collectorId });
            const ok = handleResult(result, null);
            if (ok) setDone({ handover: result.handover, lines: preview, received });
            return ok;
          }}
        />
      }
    >
      <Panel>
        {CURRENCIES.filter((currency) => row.total[currency] !== 0).map((currency) => (
          <div key={currency} className="px-4 py-3.5">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-[0.9375rem] text-fg-muted">{currency === "ARS" ? "Pesos" : "Dólares"}</span>
              <Money cents={row.total[currency]} currency={currency} className="text-[1.75rem] leading-none font-bold text-fg" />
            </div>
            <div className="mt-2 flex justify-between gap-3 text-[0.875rem] text-fg-muted">
              <span>
                Efectivo <strong className="num text-fg">{formatMoney(row.cash[currency], currency)}</strong>
              </span>
              <span>
                Transferencias <strong className="num text-fg">{formatMoney(row.transfer[currency], currency)}</strong>
              </span>
            </div>
          </div>
        ))}
      </Panel>

      {preview.length > 0 ? (
        <div className="mt-4 flex flex-col gap-2">
          {preview.map((line) => (
            <Notice key={line} tone="success">
              {line}
            </Notice>
          ))}
        </div>
      ) : null}

      <h3 className="mt-6 mb-2 text-[0.9375rem] font-semibold text-fg">
        {row.payments.length === 1 ? "El cobro que te entrega" : `Los ${row.payments.length} cobros que te entrega`}
      </h3>
      <Panel>
        {row.payments.map((payment) => {
          const context = paymentContext(data, payment);
          return (
            <Row
              key={payment.id}
              title={fullName(context.customer)}
              subtitle={`${METHOD_SHORT[payment.method]} · ${formatDateTime(payment.createdAt)} h`}
              right={<Money cents={paymentTotal(payment)} currency={payment.currency} className="font-semibold text-fg" />}
              onClick={() => ui.show("receipt", payment.id)}
              ariaLabel={`Ver recibo ${payment.receiptNumber}`}
            />
          );
        })}
      </Panel>
    </BottomSheet>
  );
}

// ---------------------------------------------------------------------------------------------
// Anular pago
// ---------------------------------------------------------------------------------------------

export function VoidPaymentSheet() {
  const { open, value, session } = useSheetValue(useUi((s) => s.voidPayment));
  if (!value) return null;
  return <VoidFlow key={session} paymentId={value} open={open} />;
}

function VoidFlow({ paymentId, open }: { paymentId: string; open: boolean }) {
  const data = useDemoData();
  const session = useSession();
  const [reason, setReason] = useState("");
  const close = () => ui.hide("voidPayment");
  const payment = data.payments.find((p) => p.id === paymentId);

  const effects = useMemo(() => {
    if (!payment || !session) return [];
    const lines = data.allocations
      .filter((a) => a.paymentId === payment.id)
      .sort((a, b) => a.installmentNumber - b.installmentNumber)
      .map(
        (a) => `${installmentLabel(a.installmentNumber)} vuelve a deber ${formatMoney(a.amountCents, payment.currency)}.`,
      );
    const certificate = latestCertificate(data, payment.operationId);
    const operation = data.operations.find((o) => o.id === payment.operationId);
    if (operation?.status === "completed") lines.push("Esta cuenta se vuelve a abrir: vuelve a figurar con deuda.");
    if (certificate?.status === "valid") lines.push(`Se anula el Libre de Deuda ${certificate.code}.`);
    if (payment.reconciliationStatus === "unreconciled") {
      lines.push(`Sale de la plata en mano de ${teamMember(data, payment.collectedById)?.firstName ?? "el cobrador"}.`);
    }
    const result = commands.voidPayment(data, { paymentId, reason: "vista previa" }, previewContext(session.userId));
    if (result.ok) lines.push(...commissionLines(result.commissionChanges, data));
    return lines;
  }, [data, payment, paymentId, session]);

  if (!payment) return null;
  const context = paymentContext(data, payment);
  const total = formatMoney(paymentTotal(payment), payment.currency);
  const missing = reason.trim().length < 4;

  return (
    <BottomSheet
      open={open}
      onOpenChange={(next) => !next && close()}
      title="Anular un pago"
      description={`${payment.receiptNumber} · ${fullName(context.customer)} · ${total}`}
      tall
      footer={
        <>
          {missing ? (
            <p className="mb-2 text-center text-[0.875rem] text-fg-muted">Escribí el motivo para poder anular.</p>
          ) : null}
          <SlideToConfirm
            tone="danger"
            label="Deslizá para anular"
            detail={`El pago de ${total}`}
            disabled={missing}
            onConfirm={() => {
              const result = demoActions.voidPayment({ paymentId, reason: reason.trim() });
              const ok = handleResult(result, `Pago ${payment.receiptNumber} anulado`);
              if (ok) close();
              return ok;
            }}
          />
        </>
      }
    >
      <Notice tone="danger" title="Esto no se puede deshacer">
        El recibo queda marcado como anulado para siempre, con tu nombre, la fecha y el motivo.
      </Notice>

      <h3 className="mt-5 mb-2 text-[0.9375rem] font-semibold text-fg">Qué va a pasar</h3>
      <ul className="divide-y divide-hairline rounded-xl border border-hairline">
        {effects.map((line) => (
          <li key={line} className="px-3.5 py-2.5 text-[0.9375rem] leading-snug text-fg">
            {line}
          </li>
        ))}
      </ul>

      <Field label="Motivo de la anulación" hint="Queda guardado en el recibo anulado, a la vista de tu equipo." className="mt-5">
        {({ id, describedBy }) => (
          <TextArea
            id={id}
            aria-describedby={describedBy}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Ej.: se cargó dos veces el mismo cobro"
          />
        )}
      </Field>
    </BottomSheet>
  );
}

// ---------------------------------------------------------------------------------------------
// ¿A quién le cobrás?
// ---------------------------------------------------------------------------------------------

export function CollectSheet() {
  const open = useUi((s) => s.collect);
  const data = useDemoData();
  const today = useToday();
  const [query, setQuery] = useState("");

  const rows = useMemo(
    () =>
      operationRows(data, today)
        .filter((row) => row.operation.status === "active" && row.summary.outstandingCents > 0)
        .filter((row) => matchesQuery(row.customer, query))
        .sort((a, b) => {
          const overdue = Number(b.summary.overdueCents > 0) - Number(a.summary.overdueCents > 0);
          if (overdue !== 0) return overdue;
          return (a.summary.nextInstallment?.dueDate ?? "") < (b.summary.nextInstallment?.dueDate ?? "") ? -1 : 1;
        }),
    [data, today, query],
  );

  return (
    <BottomSheet
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          ui.hide("collect");
          setQuery("");
        }
      }}
      title="¿A quién le cobrás?"
      tall
    >
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-fg-subtle" aria-hidden />
        <TextInput
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Nombre o DNI"
          aria-label="Buscar cliente por nombre o DNI"
          className="pl-12"
          enterKeyHint="search"
        />
      </div>
      {rows.length === 0 ? (
        <EmptyState icon={Search} title="No hay nadie con ese nombre o DNI" className="mt-4">
          Revisá cómo está escrito. Acá solo aparecen los clientes que deben cuotas.
        </EmptyState>
      ) : (
        <Panel className="mt-4">
          {rows.map((row) => {
            const next = row.summary.nextInstallment;
            const overdue = row.summary.overdueCents > 0;
            return (
              <Row
                key={row.operation.id}
                title={fullName(row.customer)}
                subtitle={
                  <>
                    {row.operation.itemName}
                    {next ? (
                      <span className={overdue ? "block font-medium text-danger-text" : "block"}>
                        {installmentLabel(next.number)} · {dueLabel(next.dueDate, today).toLowerCase()}
                      </span>
                    ) : null}
                  </>
                }
                right={<Money cents={owedNowCents(row)} currency={row.operation.currency} className="font-semibold text-fg" />}
                onClick={() => {
                  ui.hide("collect");
                  setQuery("");
                  ui.show("payment", row.operation.id);
                }}
              />
            );
          })}
        </Panel>
      )}
    </BottomSheet>
  );
}

// ---------------------------------------------------------------------------------------------
// Menú "Nueva" del dueño
// ---------------------------------------------------------------------------------------------

export function NewMenuSheet() {
  const open = useUi((s) => s.newMenu);
  const go = (action: () => void) => {
    ui.hide("newMenu");
    action();
  };
  return (
    <BottomSheet open={open} onOpenChange={(next) => !next && ui.hide("newMenu")} title="¿Qué querés cargar?">
      <Panel>
        <Row
          leading={<HandCoins className="size-6 text-fg-muted" aria-hidden />}
          title="Cobrar una cuota"
          subtitle="Entra directo a tu caja"
          onClick={() => go(() => ui.show("collect", true))}
        />
        <Row
          leading={<ShoppingBag className="size-6 text-fg-muted" aria-hidden />}
          title="Venta en cuotas"
          subtitle="Un producto del stock, con su plan"
          onClick={() => go(() => ui.show("sale", {}))}
        />
        <Row
          leading={<Banknote className="size-6 text-fg-muted" aria-hidden />}
          title="Préstamo en efectivo"
          subtitle="Queda aprobado en el momento"
          onClick={() => go(() => ui.show("loan", {}))}
        />
        <Row
          leading={<UserPlus className="size-6 text-fg-muted" aria-hidden />}
          title="Cliente nuevo"
          subtitle="Con su código para entrar a ver sus cuotas"
          onClick={() => go(() => ui.show("customerForm", true))}
        />
        <Row
          leading={<Package className="size-6 text-fg-muted" aria-hidden />}
          title="Producto nuevo"
          subtitle="Costo, stock y planes de cuotas"
          onClick={() => go(() => ui.show("product", { id: null }))}
        />
      </Panel>
    </BottomSheet>
  );
}

/** Estado de rendición de un pago, para listas. */
export function ReconciliationPill({ status }: { status: "unreconciled" | "pending_owner_verification" | "reconciled" }) {
  return status === "reconciled" ? (
    <StatusPill tone="success">Rendido</StatusPill>
  ) : status === "unreconciled" ? (
    <StatusPill tone="warning">Sin rendir</StatusPill>
  ) : (
    <StatusPill tone="warning">Por confirmar</StatusPill>
  );
}
