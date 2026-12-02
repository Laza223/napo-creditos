"use client";

import {
  ArrowRightLeft,
  Banknote,
  CircleCheck,
  FileText,
  Landmark,
  MessageCircle,
  PartyPopper,
  ShieldCheck,
} from "lucide-react";
import { useMemo, useState } from "react";
import type * as React from "react";
import { MoneyInput } from "@/components/shared/money-input";
import { verifyUrl } from "@/components/shared/documents";
import { Money } from "@/components/shared/money";
import { InstallmentStatusPill } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  computeLateFee,
  getInstallmentStatus,
  installmentLabel,
  remainingCents,
  summarizeOperation,
} from "@/lib/business-rules";
import { dueLabel } from "@/lib/dates";
import { handleResult } from "@/lib/feedback";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import { openWhatsapp, receiptMessage, whatsappUrl } from "@/lib/whatsapp";
import type { PaymentOutcome } from "@/store/commands";
import { demoActions, useDemoData, useSession, useToday } from "@/store/demo-store";
import { customerById, fullName, installmentsOf } from "@/store/selectors";
import { useUi } from "@/store/ui-store";
import type { PaymentMethod } from "@/types/domain";

type MethodOption = {
  method: PaymentMethod;
  title: string;
  hint: string;
  icon: React.ComponentType<{ className?: string }>;
};

const SELLER_METHODS: MethodOption[] = [
  { method: "cash", title: "Efectivo en mano", hint: "Suma a tu plata para rendir", icon: Banknote },
  {
    method: "transfer_collector",
    title: "Transferencia a mi cuenta",
    hint: "Suma a tu plata para rendir",
    icon: ArrowRightLeft,
  },
  {
    method: "transfer_owner",
    title: "Transferencia directa al dueño",
    hint: "No suma a tu caja: la confirma el dueño",
    icon: Landmark,
  },
];

const OWNER_METHODS: MethodOption[] = [
  { method: "cash", title: "Efectivo", hint: "Entra directo a caja", icon: Banknote },
  { method: "transfer_owner", title: "Transferencia", hint: "A tu cuenta, ya verificada", icon: Landmark },
];

/** El corazón de la demo: cobrar en la calle en pocos toques. Se abre con `useUi().openPayment(id)`. */
export function QuickPaymentDrawer() {
  const operationId = useUi((s) => s.paymentOperationId);
  const close = useUi((s) => s.closePayment);
  return (
    <Drawer open={Boolean(operationId)} onOpenChange={(open) => (open ? null : close())} repositionInputs={false}>
      <DrawerContent className="mx-auto max-h-[94dvh] w-full max-w-xl bg-canvas data-[vaul-drawer-direction=bottom]:max-h-[94dvh]">
        {operationId ? <PaymentFlow key={operationId} operationId={operationId} onClose={close} /> : null}
      </DrawerContent>
    </Drawer>
  );
}

function PaymentFlow({ operationId, onClose }: { operationId: string; onClose: () => void }) {
  const data = useDemoData();
  const session = useSession();
  const today = useToday();
  const openReceipt = useUi((s) => s.openReceipt);
  const openCertificate = useUi((s) => s.openCertificate);
  const isOwner = session?.role === "owner";
  const methods = isOwner ? OWNER_METHODS : SELLER_METHODS;

  const operation = data.operations.find((o) => o.id === operationId);
  const customer = operation ? customerById(data, operation.customerId) : undefined;
  const installments = useMemo(() => installmentsOf(data, operationId), [data, operationId]);
  const summary = useMemo(() => summarizeOperation(installments, today), [installments, today]);
  const lateFee = useMemo(
    () => (operation ? computeLateFee(installments, data.brand.lateFee, operation.currency, today) : null),
    [installments, data.brand.lateFee, operation, today],
  );

  const current = summary.nextInstallment;
  const currentRemaining = current ? remainingCents(current) : 0;
  const [amount, setAmount] = useState<number | null>(currentRemaining || null);
  const [applyFee, setApplyFee] = useState(true);
  const [feeOverride, setFeeOverride] = useState<number | null>(null);
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [outcome, setOutcome] = useState<PaymentOutcome | null>(null);

  if (!operation || !customer) return null;
  const currency = operation.currency;

  if (outcome) {
    return (
      <SuccessScreen
        outcome={outcome}
        onClose={onClose}
        onReceipt={() => openReceipt(outcome.payment.id)}
        onCertificate={outcome.certificate ? () => openCertificate(outcome.certificate!.code) : undefined}
        onWhatsapp={() =>
          openWhatsapp(
            whatsappUrl(
              customer.phone,
              receiptMessage({
                brand: data.brand,
                customerFirstName: customer.firstName,
                receiptNumber: outcome.payment.receiptNumber,
                amountCents: outcome.payment.amountCents,
                lateFeeCents: outcome.payment.lateFeeCents,
                currency,
                itemName: operation.itemName,
                appliedDescription: outcome.description,
                outstandingCents: outcome.outstandingAfterCents,
                completed: outcome.completed,
                certificateCode: outcome.certificate?.code,
                verifyUrl: outcome.certificate ? verifyUrl(outcome.certificate.code) : null,
              }),
              data.brand,
            ),
          )
        }
      />
    );
  }

  if (operation.status !== "active" || !current) {
    return (
      <div className="p-6 text-center">
        <DrawerTitle className="font-display text-lg font-semibold text-ink">No hay nada para cobrar</DrawerTitle>
        <DrawerDescription className="mt-2 text-fg-muted">
          {operation.status === "pending_approval"
            ? "Este préstamo todavía espera la aprobación del dueño."
            : "Esta operación ya está saldada."}
        </DrawerDescription>
        <Button className="mt-6 w-full" size="lg" onClick={onClose}>
          Volver
        </Button>
      </div>
    );
  }

  const feeSuggested = lateFee?.totalCents ?? 0;
  const feeCents = feeSuggested > 0 && applyFee ? (feeOverride ?? feeSuggested) : 0;
  const tooMuch = amount !== null && amount > summary.outstandingCents;
  const valid = amount !== null && amount > 0 && !tooMuch;
  const half = Math.ceil(currentRemaining / 2 / 100) * 100;
  const currentStatus = getInstallmentStatus(current, today);

  const chips = [
    { label: "Resto de cuota", value: currentRemaining },
    { label: "Mitad", value: half },
    { label: "Saldar todo", value: summary.outstandingCents },
  ].filter((chip, index, all) => chip.value > 0 && all.findIndex((c) => c.value === chip.value) === index);

  function submit() {
    if (!valid || amount === null || !operation) return;
    const result = demoActions.registerPayment({
      operationId: operation.id,
      amountCents: amount,
      lateFeeCents: feeCents,
      method,
      reference: method === "cash" ? null : reference,
      note,
    });
    if (handleResult(result, null)) setOutcome(result.outcome);
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="overflow-y-auto px-4 pt-2 pb-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <DrawerTitle className="font-display text-xl font-semibold text-ink">Cobrar a {fullName(customer)}</DrawerTitle>
            <DrawerDescription className="mt-0.5 truncate text-[15px] text-fg-muted">
              {operation.itemName} · {operation.code}
            </DrawerDescription>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-hairline shadow-card">
          <div className="col-span-2 flex items-center justify-between gap-3 bg-surface px-4 py-3">
            <div>
              <p className="text-sm text-fg-muted">Cuota actual</p>
              <p className="font-display text-lg font-semibold text-ink">
                {installmentLabel(current.number)}
                <span className="ml-2 text-sm font-normal text-fg-muted">{dueLabel(current.dueDate, today)}</span>
              </p>
            </div>
            <InstallmentStatusPill status={currentStatus} />
          </div>
          <div className="bg-surface px-4 py-3">
            <p className="text-sm text-fg-muted">Falta de esta cuota</p>
            <Money cents={currentRemaining} currency={currency} className="text-lg font-semibold text-ink" />
            {current.paidCents > 0 ? (
              <p className="text-xs text-fg-subtle">
                Ya pagó <span className="num">{formatMoney(current.paidCents, currency)}</span>
              </p>
            ) : null}
          </div>
          <div className="bg-surface px-4 py-3">
            <p className="text-sm text-fg-muted">Saldo total del plan</p>
            <Money cents={summary.outstandingCents} currency={currency} className="text-lg font-semibold text-ink" />
            <p className="text-xs text-fg-subtle">
              {summary.paidCount} de {summary.totalCount} cuotas pagas
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-2.5">
          <Label htmlFor="pay-amount" className="text-[15px] font-semibold text-ink">
            ¿Cuánto te paga?
          </Label>
          <div className="flex gap-2 overflow-x-auto no-scrollbar">
            {chips.map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={() => setAmount(chip.value)}
                className={cn(
                  "flex h-14 min-w-[100px] flex-1 flex-col items-center justify-center rounded-xl border px-2 whitespace-nowrap transition-colors",
                  amount === chip.value
                    ? "border-ink bg-ink text-on-ink"
                    : "border-line bg-surface text-ink hover:border-focus",
                )}
              >
                <span className="text-[12.5px] font-medium opacity-80">{chip.label}</span>
                <span className="num text-[15px] font-semibold">{formatMoney(chip.value, currency)}</span>
              </button>
            ))}
          </div>
          <MoneyInput
            id="pay-amount"
            size="xl"
            currency={currency}
            valueCents={amount}
            onChangeCents={setAmount}
            invalid={tooMuch}
            ariaLabel="Monto a cobrar"
          />
          {tooMuch ? (
            <p className="text-sm font-medium text-danger-text" role="alert">
              Es más de lo que debe en todo el plan ({formatMoney(summary.outstandingCents, currency)}).
            </p>
          ) : (
            <p className="text-sm text-fg-subtle">Se aplica primero a la cuota más vieja. Puede ser un pago parcial.</p>
          )}
        </div>

        {feeSuggested > 0 ? (
          <div
            className={cn(
              "mt-4 rounded-2xl border p-4 transition-colors",
              applyFee ? "border-warning/50 bg-warning-tint" : "border-line bg-surface",
            )}
          >
            <div className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <label htmlFor="late-fee" className="block text-[15px] font-semibold text-ink">
                  {applyFee ? (
                    <>
                      Aplicar recargo por atraso (+<span className="num">{formatMoney(feeCents, currency)}</span>)
                    </>
                  ) : (
                    "Atraso perdonado"
                  )}
                </label>
                <p className="mt-0.5 text-sm text-fg-muted">
                  {applyFee
                    ? `Sugerido: ${data.brand.lateFee.mode === "percent" ? `${data.brand.lateFee.percentBps / 100}%` : formatMoney(data.brand.lateFee.fixedCents[currency], currency)} por semana de atraso. Va aparte en el recibo.`
                    : "No se cobra recargo en este pago."}
                </p>
              </div>
              <Switch
                id="late-fee"
                checked={applyFee}
                onCheckedChange={setApplyFee}
                className="scale-125"
                aria-label="Aplicar recargo por atraso"
              />
            </div>
            {applyFee ? (
              <div className="mt-3 flex items-center gap-2">
                <MoneyInput
                  currency={currency}
                  valueCents={feeOverride ?? feeSuggested}
                  onChangeCents={(cents) => setFeeOverride(cents ?? 0)}
                  ariaLabel="Monto del recargo"
                  className="flex-1"
                />
                <Button variant="ghost" onClick={() => setApplyFee(false)}>
                  Perdonar atraso
                </Button>
              </div>
            ) : null}
          </div>
        ) : null}

        <fieldset className="mt-5 grid gap-2">
          <legend className="mb-2.5 text-[15px] font-semibold text-ink">¿Cómo te paga?</legend>
          {methods.map((option) => {
            const Icon = option.icon;
            const selected = method === option.method;
            return (
              <button
                key={option.method}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setMethod(option.method)}
                className={cn(
                  "flex items-center gap-3 rounded-xl border p-3 text-left transition-colors",
                  selected ? "border-ink bg-surface ring-2 ring-ink" : "border-line bg-surface hover:border-focus",
                )}
              >
                <span
                  className={cn(
                    "flex size-11 shrink-0 items-center justify-center rounded-lg",
                    selected ? "bg-ink text-on-ink" : "bg-field text-fg-muted",
                  )}
                >
                  <Icon className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-semibold text-ink">{option.title}</span>
                  <span className="block text-sm text-fg-muted">{option.hint}</span>
                </span>
                <span
                  aria-hidden
                  className={cn(
                    "flex size-5 shrink-0 items-center justify-center rounded-full border-2",
                    selected ? "border-ink" : "border-line",
                  )}
                >
                  {selected ? <span className="size-2.5 rounded-full bg-ink" /> : null}
                </span>
              </button>
            );
          })}
        </fieldset>

        {method !== "cash" ? (
          <div className="mt-4 grid gap-2">
            <Label htmlFor="pay-ref" className="text-sm font-medium text-ink">
              Nº de operación de la transferencia (opcional)
            </Label>
            <Input id="pay-ref" value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Ej.: #MP-884120" />
          </div>
        ) : null}

        <div className="mt-4 grid gap-2">
          <Label htmlFor="pay-note" className="text-sm font-medium text-ink">
            Nota (opcional)
          </Label>
          <Input id="pay-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ej.: pagó en el negocio" />
        </div>
      </div>

      <div className="border-t border-line bg-surface p-3 pb-[max(12px,env(safe-area-inset-bottom))]">
        <Button size="xl" className="w-full" disabled={!valid} onClick={submit}>
          {valid && amount !== null ? (
            <>
              Cobrar <span className="num">{formatMoney(amount + feeCents, currency)}</span>
            </>
          ) : (
            "Poné cuánto te paga"
          )}
        </Button>
      </div>
    </div>
  );
}

function SuccessScreen({
  outcome,
  onClose,
  onReceipt,
  onCertificate,
  onWhatsapp,
}: {
  outcome: PaymentOutcome;
  onClose: () => void;
  onReceipt: () => void;
  onCertificate?: () => void;
  onWhatsapp: () => void;
}) {
  const { payment } = outcome;
  const total = payment.amountCents + payment.lateFeeCents;
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <div className="flex flex-col items-center bg-success-text px-6 pt-8 pb-7 text-center text-white">
        <span className="flex size-16 animate-rise items-center justify-center rounded-full bg-white/15">
          {outcome.completed ? <PartyPopper className="size-9" /> : <CircleCheck className="size-9" />}
        </span>
        <DrawerTitle className="mt-4 font-display text-2xl font-semibold text-white">
          {outcome.completed ? "¡Plan saldado!" : "Cobro registrado"}
        </DrawerTitle>
        <p className="num mt-1 font-display text-4xl font-semibold">{formatMoney(total, payment.currency)}</p>
        <DrawerDescription className="num mt-1 text-sm text-white/80">Recibo {payment.receiptNumber}</DrawerDescription>
      </div>

      <div className="grid gap-3 p-4">
        <div className="rounded-2xl bg-surface p-4 shadow-card">
          <p className="text-[17px] leading-snug font-semibold text-ink">{outcome.description}.</p>
          {payment.lateFeeCents > 0 ? (
            <p className="mt-1 text-[15px] text-fg-muted">
              Recargo por atraso: <span className="num">{formatMoney(payment.lateFeeCents, payment.currency)}</span>
            </p>
          ) : null}
          <p className="mt-2 text-[15px] text-fg-muted">
            {outcome.completed ? (
              "No le queda deuda en este plan."
            ) : (
              <>
                Le queda por pagar{" "}
                <span className="num font-semibold text-ink">
                  {formatMoney(outcome.outstandingAfterCents, payment.currency)}
                </span>
                .
              </>
            )}
          </p>
          {payment.reconciliationStatus === "pending_owner_verification" ? (
            <p className="mt-3 rounded-lg bg-warning-tint px-3 py-2 text-sm text-warning-text">
              El dueño tiene que confirmar esta transferencia. No suma a tu plata en mano.
            </p>
          ) : null}
          {payment.reconciliationStatus === "unreconciled" ? (
            <p className="mt-3 rounded-lg bg-field px-3 py-2 text-sm text-fg-muted">
              Se sumó a tu plata en mano para rendir.
            </p>
          ) : null}
        </div>

        {outcome.certificate && onCertificate ? (
          <button
            type="button"
            onClick={onCertificate}
            className="flex items-center gap-3 rounded-2xl border border-success/40 bg-success-tint p-4 text-left"
          >
            <ShieldCheck className="size-7 shrink-0 text-success-text" />
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-success-text">Certificado de Libre de Deuda emitido</span>
              <span className="num block text-sm text-success-text/80">{outcome.certificate.code} · tocá para verlo</span>
            </span>
          </button>
        ) : null}

        <Button size="xl" className="w-full" onClick={onWhatsapp}>
          <MessageCircle /> Enviar Recibo por WhatsApp
        </Button>
        <Button size="lg" variant="outline" className="w-full" onClick={onReceipt}>
          <FileText /> Ver / Descargar Recibo
        </Button>
        <Button size="lg" variant="ghost" className="w-full" onClick={onClose}>
          Listo
        </Button>
      </div>
    </div>
  );
}
