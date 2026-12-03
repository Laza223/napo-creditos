"use client";

import { ArrowRight, Banknote, Check, FileText, Landmark, MessageCircle, Smartphone } from "lucide-react";
import { useMemo, useState } from "react";
import { SlideToConfirm } from "@/components/actions/slide-to-confirm";
import { Ring } from "@/components/brand/ring";
import { Money } from "@/components/money/money";
import { Keypad, type KeypadKey } from "@/components/money/money-field";
import { CopyButton, Notice } from "@/components/shared/bits";
import { ChoiceList, Field, TextInput } from "@/components/shared/fields";
import { BottomSheet } from "@/components/shared/sheet";
import { useSheetValue } from "@/components/shared/use-sheet-value";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { absoluteUrl, verifyPath } from "@/lib/browser";
import {
  allocatePaymentFIFO,
  describeLateFeeRule,
  installmentLabel,
  pendingLateFee,
  remainingCents,
} from "@/lib/business-rules";
import { dueLabel } from "@/lib/dates";
import { handleResult } from "@/lib/feedback";
import { centsToInput, formatByCurrency, formatMoney, formatMoneyInput, parseMoneyInput } from "@/lib/money";
import { cn } from "@/lib/utils";
import { openWhatsapp, receiptMessage, whatsappUrl } from "@/lib/whatsapp";
import { demoActions, useBrand, useDemoData, useOwnerName, useSession, useToday } from "@/store/demo-store";
import { moneyInHandByCollector, operationRow, owedNowCents, receiptView } from "@/store/selectors";
import { ui, useUi } from "@/store/ui-store";
import type { PaymentMethod } from "@/types/domain";

export function PaymentSheet() {
  const { open, value, session } = useSheetValue(useUi((s) => s.payment));
  if (!value) return null;
  return <PaymentFlow key={session} operationId={value} open={open} />;
}

function PaymentFlow({ operationId, open }: { operationId: string; open: boolean }) {
  const data = useDemoData();
  const today = useToday();
  const brand = useBrand();
  const session = useSession();
  const ownerName = useOwnerName();
  const isOwner = session?.role === "owner";

  const row = useMemo(() => {
    const operation = data.operations.find((o) => o.id === operationId);
    return operation ? operationRow(data, operation, today) : null;
  }, [data, operationId, today]);

  const [amountText, setAmountText] = useState(() => (row ? centsToInput(owedNowCents(row)) : ""));
  const [editing, setEditing] = useState(false);
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [chargeFee, setChargeFee] = useState(true);
  const [reference, setReference] = useState("");
  const [paymentId, setPaymentId] = useState<string | null>(null);

  const close = () => ui.hide("payment");

  if (!row || !row.customer) {
    return (
      <BottomSheet open={open} onOpenChange={(next) => !next && close()} title="No encontramos ese crédito">
        <Notice tone="danger">Puede que se haya borrado al reiniciar la demo. Cerrá y volvé a buscarlo.</Notice>
      </BottomSheet>
    );
  }

  const { operation, customer, summary, installments } = row;
  const currency = operation.currency;
  const firstName = customer.firstName;

  // ---- Paso 2: el cobro ya quedó registrado ---------------------------------------------
  const receipt = paymentId ? receiptView(data, paymentId) : null;
  if (receipt) {
    const inHand = moneyInHandByCollector(data).find((r) => r.collectorId === session?.userId)?.total;
    const { payment } = receipt;
    const sendReceipt = () =>
      openWhatsapp(
        whatsappUrl(
          customer.phone,
          receiptMessage({
            brand,
            customerFirstName: firstName,
            receiptNumber: payment.receiptNumber,
            amountCents: payment.amountCents,
            lateFeeCents: payment.lateFeeCents,
            currency,
            itemName: operation.itemName,
            appliedDescription: capitalize(receipt.description),
            outstandingCents: receipt.outstandingAfterCents,
            completed: receipt.completed,
            certificateCode: receipt.certificate?.code,
            verifyUrl: receipt.certificate ? absoluteUrl(verifyPath(receipt.certificate.code)) : null,
          }),
          brand,
        ),
      );
    return (
      <BottomSheet
        open={open}
        onOpenChange={(next) => !next && close()}
        title="Cobro registrado"
        footer={
          <div className="flex flex-col gap-2">
            <Button variant="whatsapp" size="lg" block className="h-auto min-h-14 py-1.5 text-left leading-tight whitespace-normal" onClick={sendReceipt}>
              <MessageCircle aria-hidden />
              Mandar recibo a {firstName} por WhatsApp
            </Button>
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="secondary"
                block
                onClick={() => {
                  close();
                  ui.show("receipt", payment.id);
                }}
              >
                <FileText aria-hidden />
                Ver recibo
              </Button>
              <Button variant="ghost" block onClick={close}>
                Listo
              </Button>
            </div>
          </div>
        }
      >
        <div className="flex flex-col items-center pt-2 text-center">
          <span className="grid size-16 animate-rise place-items-center rounded-full bg-success text-on-success">
            <Check className="size-9" strokeWidth={2.75} aria-hidden />
          </span>
          <p className="mt-4 text-[0.9375rem] text-fg-muted">Le cobraste a {customer.firstName} {customer.lastName}</p>
          <Money cents={receipt.totalCents} currency={currency} className="mt-1 text-[2.75rem] leading-none font-bold text-fg" />
          <p className="mt-2 font-mono text-[0.9375rem] text-fg-muted">{payment.receiptNumber}</p>
        </div>

        <div className="mt-6 flex flex-col gap-3">
          <Notice tone="neutral" title={staffVoice(receipt.description) + "."}>
            {receipt.completed ? (
              "Terminó de pagar: ya no debe nada."
            ) : (
              <>
                Le queda por pagar <strong className="text-fg">{formatMoney(receipt.outstandingAfterCents, currency)}</strong>.
              </>
            )}
            {payment.lateFeeCents > 0 ? ` Incluye ${formatMoney(payment.lateFeeCents, currency)} de recargo por atraso.` : ""}
            {receipt.forgivenCents > 0 ? ` Le perdonaste ${formatMoney(receipt.forgivenCents, currency)} de recargo.` : ""}
          </Notice>

          {receipt.certificate ? (
            <Notice tone="success" title="Se emitió su Libre de Deuda">
              <span className="font-mono">{receipt.certificate.code}</span>. Va incluido en el mensaje de WhatsApp.
            </Notice>
          ) : null}

          {isOwner ? (
            <Notice tone="success" title="Ya está en tu caja">
              Lo cobraste vos: no hay nada que rendir.
            </Notice>
          ) : payment.reconciliationStatus === "pending_owner_verification" ? (
            <Notice tone="warning" title={`Falta que ${ownerName} confirme la transferencia`}>
              No suma a tu plata en mano. Cuando la vea en su cuenta, la confirma.
            </Notice>
          ) : (
            <Notice tone="warning" title={`Ahora tenés en mano ${inHand ? formatByCurrency(inHand) : formatMoney(0, currency)}`}>
              Se la tenés que rendir a {ownerName}.
            </Notice>
          )}
        </div>
      </BottomSheet>
    );
  }

  // ---- Paso 1: cuánto, a dónde va y cómo paga --------------------------------------------
  const amountCents = parseMoneyInput(amountText) ?? 0;
  const next = summary.nextInstallment;
  const nextCents = next ? remainingCents(next) : 0;
  const allocation = amountCents > 0 ? allocatePaymentFIFO(installments, amountCents) : null;
  const fee = pendingLateFee(installments, data.payments, brand.lateFee, currency, today);
  const feeCents = chargeFee ? fee.totalCents : 0;
  const tooMuch = amountCents > summary.outstandingCents;

  const shortcuts: { label: string; cents: number }[] = [];
  if (nextCents > 0) shortcuts.push({ label: next ? installmentLabel(next.number) : "Cuota", cents: nextCents });
  if (summary.overdueCents > 0 && summary.overdueCents !== nextCents) {
    shortcuts.push({ label: "Lo vencido", cents: summary.overdueCents });
  }
  if (summary.outstandingCents !== nextCents) shortcuts.push({ label: "Todo", cents: summary.outstandingCents });

  const onKey = (key: KeypadKey) => {
    setAmountText((text) => {
      if (key === "del") return formatMoneyInput(text.slice(0, -1));
      if (key === ",") return text.includes(",") ? text : `${text || "0"},`;
      return formatMoneyInput(text + key);
    });
  };

  const methods: { value: PaymentMethod; label: string; hint: string; icon: typeof Banknote }[] = isOwner
    ? [
        { value: "cash", label: "Efectivo", hint: "Entra directo a tu caja", icon: Banknote },
        { value: "transfer_owner", label: "Transferencia", hint: `A tu alias ${brand.transferAlias}`, icon: Landmark },
      ]
    : [
        { value: "cash", label: "Efectivo", hint: "Queda en tu plata en mano", icon: Banknote },
        { value: "transfer_collector", label: "Transferencia a mí", hint: "Queda en tu plata en mano", icon: Smartphone },
        {
          value: "transfer_owner",
          label: `Transferencia a ${ownerName}`,
          hint: `La confirma ${ownerName}. No suma a tu plata en mano`,
          icon: Landmark,
        },
      ];

  const blocked = amountCents <= 0 ? "Poné cuánto te da para poder cobrar." : tooMuch ? "Bajá el monto para poder cobrar." : null;

  const submit = () => {
    const result = demoActions.registerPayment({
      operationId,
      amountCents,
      lateFeeCents: feeCents,
      lateFeeSuggestedCents: fee.totalCents,
      method,
      reference: method === "cash" ? null : reference.trim() || null,
      note: null,
    });
    const ok = handleResult(result, null);
    if (ok) setPaymentId(result.outcome.payment.id);
    return ok;
  };

  return (
    <BottomSheet
      open={open}
      onOpenChange={(nextOpen) => !nextOpen && close()}
      title={`Cobrar a ${customer.firstName} ${customer.lastName}`}
      description={
        <>
          {operation.itemName}
          {next ? ` · ${installmentLabel(next.number)} · ${dueLabel(next.dueDate, today).toLowerCase()}` : ""}
        </>
      }
      tall
      footer={
        <>
          {blocked ? <p className="mb-2 text-center text-[0.875rem] text-fg-muted">{blocked}</p> : null}
          <SlideToConfirm
            label="Deslizá para cobrar"
            detail={amountCents > 0 ? `${formatMoney(amountCents + feeCents, currency)} a ${firstName}` : `Poné cuánto te paga ${firstName}`}
            disabled={Boolean(blocked)}
            onConfirm={submit}
          />
        </>
      }
    >
      <button
        type="button"
        onClick={() => setEditing((value) => !value)}
        aria-expanded={editing}
        aria-label={`Monto a cobrar: ${formatMoney(amountCents, currency)}. Tocá para cambiarlo`}
        className={cn(
          "flex w-full flex-col items-center rounded-2xl border bg-surface px-4 py-4 transition-colors",
          editing ? "border-ink" : tooMuch ? "border-danger" : "border-line",
        )}
      >
        <Money cents={amountCents} currency={currency} className="text-[2.75rem] leading-none font-bold text-fg" />
        <span className="mt-2 text-[0.875rem] text-fg-muted">
          {editing ? "Escribí el monto con el teclado de abajo" : "Tocá el monto para cambiarlo"}
        </span>
      </button>

      <div className="no-scrollbar -mx-5 mt-3 flex gap-2 overflow-x-auto px-5">
        {shortcuts.map((shortcut) => {
          const selected = shortcut.cents === amountCents;
          return (
            <button
              key={shortcut.label}
              type="button"
              aria-pressed={selected}
              onClick={() => {
                setAmountText(centsToInput(shortcut.cents));
                setEditing(false);
              }}
              className={cn(
                "flex h-12 shrink-0 flex-col items-center justify-center rounded-xl border px-3.5 leading-none transition-colors",
                selected ? "border-ink bg-ink text-on-ink" : "border-line text-fg hover:bg-field",
              )}
            >
              <span className="text-[0.8125rem] font-semibold">{shortcut.label}</span>
              <span className="num mt-1 text-[0.8125rem] opacity-80">{formatMoney(shortcut.cents, currency)}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => {
            setAmountText("");
            setEditing(true);
          }}
          className="h-12 shrink-0 rounded-xl border border-line px-3.5 text-[0.8125rem] font-semibold text-fg hover:bg-field"
        >
          Otro monto
        </button>
      </div>

      {editing ? (
        <div className="mt-3">
          <Keypad onKey={onKey} />
          <Button variant="secondary" block className="mt-2" onClick={() => setEditing(false)}>
            Usar este monto
          </Button>
        </div>
      ) : null}

      <section className="mt-5" aria-live="polite">
        <h3 className="text-[0.9375rem] font-semibold text-fg">¿A dónde va esta plata?</h3>
        {tooMuch ? (
          <Notice tone="danger" className="mt-2" title="Es más de lo que debe">
            Le falta pagar {formatMoney(summary.outstandingCents, currency)} en total. No se puede cobrar de más.
          </Notice>
        ) : allocation?.ok ? (
          <ul className="mt-2 divide-y divide-hairline rounded-xl border border-hairline">
            {allocation.allocations.map((line) => (
              <li key={line.installmentId} className="flex items-center gap-3 px-3.5 py-2.5">
                <ArrowRight className="size-4 shrink-0 text-fg-subtle" aria-hidden />
                <span className="min-w-0 flex-1 text-[0.9375rem] text-fg">
                  {line.settles ? "Completa " : line.dueDate > today ? "Adelanta parte de " : "Paga parte de "}
                  <strong>{installmentLabel(line.installmentNumber)}</strong>
                  {!line.settles ? (
                    <span className="text-fg-muted">
                      {" "}
                      · le quedan {formatMoney(line.remainingBeforeCents - line.amountCents, currency)}
                    </span>
                  ) : null}
                </span>
                <Money cents={line.amountCents} currency={currency} className="text-[0.9375rem] font-semibold text-fg" />
              </li>
            ))}
            <li className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-[0.9375rem] text-fg-muted">
              <span>{allocation.outstandingAfterCents === 0 ? "Con esto termina de pagar" : "Después le queda por pagar"}</span>
              {allocation.outstandingAfterCents === 0 ? (
                <Ring total={1} paid={1} size={22} stroke={3} label="Todo pago" />
              ) : (
                <Money cents={allocation.outstandingAfterCents} currency={currency} className="font-semibold text-fg" />
              )}
            </li>
          </ul>
        ) : (
          <p className="mt-2 text-[0.9375rem] text-fg-muted">Poné un monto y te mostramos qué cuotas cubre.</p>
        )}
      </section>

      {fee.totalCents > 0 ? (
        <section className="mt-5 flex items-center gap-3 rounded-xl border border-hairline px-3.5 py-3">
          <label htmlFor="late-fee" className="min-w-0 flex-1">
            <span className="block text-[0.9375rem] font-semibold text-fg">
              {chargeFee ? `Recargo por atraso: ${formatMoney(fee.totalCents, currency)}` : "Recargo perdonado"}
            </span>
            <span className="block text-[0.875rem] leading-snug text-fg-muted">
              {chargeFee
                ? `${capitalize(describeLateFeeRule(brand.lateFee, currency))}. Se suma aparte, no toca las cuotas.`
                : `No le cobrás los ${formatMoney(fee.totalCents, currency)} de recargo. Queda anotado en el recibo.`}
            </span>
          </label>
          <Switch id="late-fee" checked={chargeFee} onCheckedChange={setChargeFee} aria-label="Cobrar recargo por atraso" />
        </section>
      ) : null}

      <section className="mt-5">
        <h3 className="mb-2 text-[0.9375rem] font-semibold text-fg">¿Cómo te paga?</h3>
        <ChoiceList ariaLabel="Forma de pago" value={method} onChange={setMethod} options={methods} />
        {method !== "cash" ? (
          <div className="mt-3 flex flex-col gap-3">
            {method === "transfer_owner" ? (
              <CopyButton variant="secondary" block text={brand.transferAlias} toastMessage="Alias copiado">
                Copiar alias {brand.transferAlias}
              </CopyButton>
            ) : null}
            <Field label="Nº de comprobante" optional>
              {({ id }) => (
                <TextInput
                  id={id}
                  value={reference}
                  onChange={(event) => setReference(event.target.value)}
                  placeholder="Ej.: MP-884120"
                  autoComplete="off"
                />
              )}
            </Field>
          </div>
        ) : null}
      </section>
    </BottomSheet>
  );
}

function capitalize(text: string): string {
  return text.charAt(0).toLocaleUpperCase("es-AR") + text.slice(1);
}

/** El recibo le habla al cliente ("completaste"); en la pantalla del cobrador se cuenta en tercera persona. */
function staffVoice(text: string): string {
  return capitalize(text.replace(/completaste/gi, "completó").replace(/adelantaste/gi, "adelantó").replace(/pagaste/gi, "pagó"));
}
