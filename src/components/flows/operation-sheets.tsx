"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Money } from "@/components/money/money";
import { SlideToConfirm } from "@/components/actions/slide-to-confirm";
import { MoneyField } from "@/components/money/money-field";
import { KeyValue, Notice } from "@/components/shared/bits";
import { ChoiceList, Field, NativeSelect, Segmented, TextInput } from "@/components/shared/fields";
import { BottomSheet } from "@/components/shared/sheet";
import { useSheetValue } from "@/components/shared/use-sheet-value";
import { FREQUENCY_PLURAL, planInstallmentCents } from "@/lib/business-rules";
import { handleResult } from "@/lib/feedback";
import { FREQUENCY_OPTIONS, METHOD_LABEL } from "@/lib/labels";
import { formatMoney } from "@/lib/money";
import { demoActions, useDemoData, useOwnerName, useSession } from "@/store/demo-store";
import { fullName, ownerCatalog, sellerCatalog, sellers } from "@/store/selectors";
import { ui, useUi } from "@/store/ui-store";
import type { Currency, Customer, Frequency, PaymentMethod } from "@/types/domain";

function sortedCustomers(customers: Customer[]): Customer[] {
  return [...customers].sort((a, b) => fullName(a).localeCompare(fullName(b), "es"));
}

function CustomerSelect({ id, value, onChange, customers }: { id: string; value: string; onChange: (id: string) => void; customers: Customer[] }) {
  return (
    <NativeSelect id={id} value={value} onChange={(event) => onChange(event.target.value)}>
      <option value="">Elegí un cliente…</option>
      {sortedCustomers(customers).map((customer) => (
        <option key={customer.id} value={customer.id}>
          {fullName(customer)}
        </option>
      ))}
    </NativeSelect>
  );
}

function parseCount(text: string): number {
  const n = Number(text.replace(/\D/g, ""));
  return Number.isInteger(n) ? n : 0;
}

interface PlanShape {
  downPaymentCents: number;
  installmentsCount: number;
  totalCents: number;
  frequency: Frequency;
}

function planLabel(plan: PlanShape, currency: Currency): string {
  const down = plan.downPaymentCents ? `Entrega inicial de ${formatMoney(plan.downPaymentCents, currency)} + ` : "";
  return `${down}${plan.installmentsCount} cuotas ${FREQUENCY_PLURAL[plan.frequency]} de ${formatMoney(planInstallmentCents(plan), currency)}`;
}

// ---------------------------------------------------------------------------------------------
// Venta en cuotas
// ---------------------------------------------------------------------------------------------

export function SaleSheet() {
  const { open, value, session } = useSheetValue(useUi((s) => s.sale));
  if (!value) return null;
  return <SaleFlow key={session} draft={value} open={open} />;
}

function SaleFlow({ draft, open }: { draft: { productId?: string; customerId?: string }; open: boolean }) {
  const router = useRouter();
  const data = useDemoData();
  const session = useSession();
  const isOwner = session?.role === "owner";
  // El vendedor trabaja con el catálogo sin costo: el dato no llega a esta pantalla.
  const catalog = useMemo(() => (isOwner ? ownerCatalog(data) : sellerCatalog(data)).filter((i) => i.product.active), [data, isOwner]);
  const costById = useMemo(
    () => (isOwner ? new Map(ownerCatalog(data).map((i) => [i.product.id, i.product.costCents])) : null),
    [data, isOwner],
  );

  const [customerId, setCustomerId] = useState(draft.customerId ?? "");
  const [productId, setProductId] = useState(draft.productId ?? "");
  const item = catalog.find((i) => i.product.id === productId);
  const [planChoice, setPlanChoice] = useState("");
  const [identifier, setIdentifier] = useState(item?.product.identifier ?? "");
  const [downMethod, setDownMethod] = useState<PaymentMethod>("cash");
  const [sellerId, setSellerId] = useState("");
  const [commissionCents, setCommissionCents] = useState<number | null>(null);
  // Ya se cargó: un segundo toque mientras la hoja se cierra no crea otra venta.
  const [sent, setSent] = useState(false);
  const [custom, setCustom] = useState<{ down: number | null; total: number | null; count: string; frequency: Frequency }>({
    down: null,
    total: null,
    count: "",
    frequency: "monthly",
  });

  const currency = item?.product.currency ?? "ARS";
  const selectedPlanId = planChoice || item?.plans[0]?.id || (isOwner ? "custom" : "");
  const isCustom = selectedPlanId === "custom";
  const plan: PlanShape | null = isCustom
    ? custom.total && parseCount(custom.count) > 0
      ? { downPaymentCents: custom.down ?? 0, totalCents: custom.total, installmentsCount: parseCount(custom.count), frequency: custom.frequency }
      : null
    : (item?.plans.find((p) => p.id === selectedPlanId) ?? null);
  const installmentCents = plan ? planInstallmentCents(plan) : 0;
  const customer = data.customers.find((c) => c.id === customerId);
  const cost = item && costById ? (costById.get(item.product.id) ?? 0) : null;
  const close = () => ui.hide("sale");

  const blocked = !customer ? "Elegí a quién se lo vendés." : !item ? "Elegí el producto." : !plan ? "Elegí o armá el plan de cuotas." : null;

  const submit = () => {
    if (!item || !plan || sent) return false;
    const result = demoActions.createSale({
      customerId,
      productId: item.product.id,
      planId: isCustom ? null : selectedPlanId,
      customPlan: isCustom ? plan : null,
      sellerId: isOwner ? sellerId || null : null,
      commissionCents: isOwner && sellerId ? commissionCents : null,
      itemIdentifier: identifier.trim() || null,
      downPaymentMethod: isOwner && downMethod === "transfer_collector" ? "transfer_owner" : downMethod,
    });
    const ok = handleResult(result, `Venta cargada: ${item.product.name} para ${customer?.firstName ?? ""}`);
    if (ok) {
      setSent(true);
      close();
      router.push(`${isOwner ? "/admin" : "/vendedor"}/operaciones/${result.operation.id}`);
    }
    return ok;
  };

  return (
    <BottomSheet
      open={open}
      onOpenChange={(next) => !next && close()}
      title="Venta en cuotas"
      tall
      footer={
        <>
          {blocked ? <p className="mb-2 text-center text-[0.875rem] text-fg-muted">{blocked}</p> : null}
          <SlideToConfirm
            label="Deslizá para vender"
            detail={item && customer ? `${item.product.name} a ${customer.firstName}` : "Completá los datos de arriba"}
            disabled={Boolean(blocked) || sent}
            onConfirm={submit}
          />
        </>
      }
    >
      <div className="flex flex-col gap-5">
        <Field label="Cliente" hint="Si es nuevo, cargalo primero desde Clientes.">
          {({ id }) => <CustomerSelect id={id} value={customerId} onChange={setCustomerId} customers={data.customers} />}
        </Field>

        <Field label="Producto">
          {({ id }) => (
            <NativeSelect
              id={id}
              value={productId}
              onChange={(event) => {
                const next = catalog.find((i) => i.product.id === event.target.value);
                setProductId(event.target.value);
                setPlanChoice("");
                setIdentifier(next?.product.identifier ?? "");
                setCommissionCents(null);
              }}
            >
              <option value="">Elegí un producto…</option>
              {catalog.map(({ product }) => (
                <option key={product.id} value={product.id} disabled={product.stock < 1}>
                  {product.name} · {product.stock < 1 ? "sin stock" : product.stock === 1 ? "queda 1" : `quedan ${product.stock}`}
                </option>
              ))}
            </NativeSelect>
          )}
        </Field>

        {item ? (
          <>
            <div>
              <p className="mb-2 text-[0.9375rem] font-semibold text-fg">Plan de cuotas</p>
              <ChoiceList
                ariaLabel="Plan de cuotas"
                value={selectedPlanId}
                onChange={(value) => {
                  setPlanChoice(value);
                  setCommissionCents(null);
                }}
                options={[
                  ...item.plans.map((p) => ({
                    value: p.id,
                    label: planLabel(p, currency),
                    hint: `Total ${formatMoney(p.totalCents, currency)}`,
                  })),
                  ...(isOwner ? [{ value: "custom", label: "Plan a medida", hint: "Armalo a mano para esta venta" }] : []),
                ]}
              />
            </div>

            {isCustom ? (
              <div className="grid grid-cols-2 gap-3 rounded-xl border border-hairline p-3.5">
                <Field label="Precio total final" hint="Incluye la entrega si tiene" className="col-span-2">
                  {({ id, describedBy }) => (
                    <MoneyField id={id} describedBy={describedBy} currency={currency} valueCents={custom.total} onChangeCents={(total) => setCustom((c) => ({ ...c, total }))} />
                  )}
                </Field>
                <Field label="Entrega inicial" optional className="col-span-2">
                  {({ id }) => (
                    <MoneyField id={id} currency={currency} valueCents={custom.down} onChangeCents={(down) => setCustom((c) => ({ ...c, down }))} />
                  )}
                </Field>
                <Field label="Cuotas">
                  {({ id }) => (
                    <TextInput
                      id={id}
                      inputMode="numeric"
                      value={custom.count}
                      onChange={(event) => setCustom((c) => ({ ...c, count: event.target.value.replace(/\D/g, "").slice(0, 3) }))}
                      placeholder="Ej.: 6"
                    />
                  )}
                </Field>
                <Field label="Cada cuánto">
                  {({ id }) => (
                    <NativeSelect id={id} value={custom.frequency} onChange={(event) => setCustom((c) => ({ ...c, frequency: event.target.value as Frequency }))}>
                      {FREQUENCY_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </NativeSelect>
                  )}
                </Field>
                {plan ? (
                  <p className="col-span-2 text-[0.9375rem] text-fg-muted">
                    Queda en <strong className="text-fg">{planLabel(plan, currency)}</strong>. Si no da exacto, la diferencia se suma en la última cuota.
                  </p>
                ) : null}
              </div>
            ) : null}

            {item.product.identifierLabel ? (
              <Field label={`${item.product.identifierLabel} de la unidad que entregás`} hint="Queda guardado en la venta y en el Libre de Deuda.">
                {({ id, describedBy }) => (
                  <TextInput
                    id={id}
                    aria-describedby={describedBy}
                    value={identifier}
                    onChange={(event) => setIdentifier(event.target.value)}
                    className="font-mono"
                    autoComplete="off"
                    autoCapitalize="characters"
                  />
                )}
              </Field>
            ) : null}

            {plan && plan.downPaymentCents > 0 ? (
              <Field
                label={`¿Cómo paga la entrega de ${formatMoney(plan.downPaymentCents, currency)}?`}
                hint="La entrega se cobra ahora y sale con su recibo."
              >
                {({ id, describedBy }) => (
                  <NativeSelect id={id} aria-describedby={describedBy} value={downMethod} onChange={(event) => setDownMethod(event.target.value as PaymentMethod)}>
                    <option value="cash">Efectivo</option>
                    {isOwner ? null : <option value="transfer_collector">{METHOD_LABEL.transfer_collector}</option>}
                    <option value="transfer_owner">{isOwner ? "Transferencia" : METHOD_LABEL.transfer_owner}</option>
                  </NativeSelect>
                )}
              </Field>
            ) : null}

            {isOwner ? (
              <>
                <Field label="Vendedor" hint="Si la vendiste vos, dejalo sin vendedor: no genera comisión.">
                  {({ id, describedBy }) => (
                    <NativeSelect id={id} aria-describedby={describedBy} value={sellerId} onChange={(event) => setSellerId(event.target.value)}>
                      <option value="">Sin vendedor (la vendí yo)</option>
                      {sellers(data).map((seller) => (
                        <option key={seller.id} value={seller.id}>
                          {fullName(seller)}
                        </option>
                      ))}
                    </NativeSelect>
                  )}
                </Field>
                {sellerId && plan ? (
                  <Field label="Comisión del vendedor" hint="Por defecto es la Cuota 1. Queda lista para pagar cuando el cliente la pague y te rindan esa plata.">
                    {({ id, describedBy }) => (
                      <MoneyField
                        id={id}
                        describedBy={describedBy}
                        currency={currency}
                        valueCents={commissionCents ?? installmentCents}
                        onChangeCents={setCommissionCents}
                      />
                    )}
                  </Field>
                ) : null}
                {plan && cost !== null ? (
                  <dl className="rounded-xl border border-hairline px-3.5">
                    <KeyValue label="Costo">
                      <Money cents={cost} currency={currency} />
                    </KeyValue>
                    <KeyValue label="Ganancia de esta venta" className="border-t border-hairline">
                      <Money cents={plan.totalCents - cost} currency={currency} />
                    </KeyValue>
                  </dl>
                ) : null}
              </>
            ) : plan ? (
              <Notice tone="neutral" title={`Tu comisión: ${formatMoney(installmentCents, currency)}`}>
                Es la Cuota 1. Queda lista para cobrar cuando esté pagada y rendida.
              </Notice>
            ) : null}
          </>
        ) : null}
      </div>
    </BottomSheet>
  );
}

// ---------------------------------------------------------------------------------------------
// Préstamo de efectivo
// ---------------------------------------------------------------------------------------------

export function LoanSheet() {
  const { open, value, session } = useSheetValue(useUi((s) => s.loan));
  if (!value) return null;
  return <LoanFlow key={session} draft={value} open={open} />;
}

function LoanFlow({ draft, open }: { draft: { customerId?: string }; open: boolean }) {
  const router = useRouter();
  const data = useDemoData();
  const session = useSession();
  const ownerName = useOwnerName();
  const isOwner = session?.role === "owner";

  const [customerId, setCustomerId] = useState(draft.customerId ?? "");
  const [currency, setCurrency] = useState<Currency>("ARS");
  const [principal, setPrincipal] = useState<number | null>(null);
  const [total, setTotal] = useState<number | null>(null);
  const [count, setCount] = useState("");
  const [frequency, setFrequency] = useState<Frequency>("weekly");
  const [sent, setSent] = useState(false);
  const [sellerId, setSellerId] = useState("");
  const [commissionCents, setCommissionCents] = useState<number | null>(null);

  const customer = data.customers.find((c) => c.id === customerId);
  const installments = parseCount(count);
  const ready = Boolean(principal && total && installments > 0);
  const installmentCents = ready && total ? Math.floor(total / installments) : 0;
  const close = () => ui.hide("loan");

  const blocked = !customer
    ? "Elegí a quién le prestás."
    : !principal
      ? "Poné cuánta plata le das."
      : !total
        ? "Poné cuánto devuelve en total."
        : total < principal
          ? "Lo que devuelve no puede ser menos de lo que le das."
          : installments < 1
            ? "Poné en cuántas cuotas lo devuelve."
            : null;

  const submit = () => {
    if (!principal || !total || sent) return false;
    const result = demoActions.createLoan({
      customerId,
      currency,
      principalCents: principal,
      totalCents: total,
      installmentsCount: installments,
      frequency,
      sellerId: isOwner ? sellerId || null : null,
      commissionCents: isOwner && sellerId ? commissionCents : null,
    });
    const message = isOwner
      ? `Préstamo cargado para ${customer?.firstName ?? ""}`
      : `Pedido enviado: ${ownerName} lo tiene que aprobar`;
    const ok = handleResult(result, message);
    if (ok) {
      setSent(true);
      close();
      router.push(`${isOwner ? "/admin" : "/vendedor"}/operaciones/${result.operation.id}`);
    }
    return ok;
  };

  return (
    <BottomSheet
      open={open}
      onOpenChange={(next) => !next && close()}
      title="Préstamo en efectivo"
      description={isOwner ? "Queda aprobado y las cuotas corren desde hoy." : `Sale como pedido: ${ownerName} lo aprueba o lo rechaza.`}
      tall
      footer={
        <>
          {blocked ? <p className="mb-2 text-center text-[0.875rem] text-fg-muted">{blocked}</p> : null}
          <SlideToConfirm
            label={isOwner ? "Deslizá para prestar" : "Deslizá para pedir el préstamo"}
            detail={
              principal && customer
                ? `${formatMoney(principal, currency)} ${isOwner ? "a" : "para"} ${customer.firstName}`
                : "Completá los datos de arriba"
            }
            disabled={Boolean(blocked) || sent}
            onConfirm={submit}
          />
        </>
      }
    >
      <div className="flex flex-col gap-5">
        <Field label="Cliente" hint="Si es nuevo, cargalo primero desde Clientes.">
          {({ id }) => <CustomerSelect id={id} value={customerId} onChange={setCustomerId} customers={data.customers} />}
        </Field>

        <div>
          <p className="mb-2 text-[0.9375rem] font-semibold text-fg">Moneda</p>
          <Segmented
            ariaLabel="Moneda del préstamo"
            value={currency}
            onChange={setCurrency}
            options={[
              { value: "ARS", label: "Pesos" },
              { value: "USD", label: "Dólares" },
            ]}
          />
        </div>

        <Field label="Le das en la mano">
          {({ id }) => <MoneyField id={id} currency={currency} valueCents={principal} onChangeCents={setPrincipal} />}
        </Field>
        <Field label="Devuelve en total">
          {({ id }) => <MoneyField id={id} currency={currency} valueCents={total} onChangeCents={setTotal} />}
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Cuotas">
            {({ id }) => (
              <TextInput
                id={id}
                inputMode="numeric"
                value={count}
                onChange={(event) => setCount(event.target.value.replace(/\D/g, "").slice(0, 3))}
                placeholder="Ej.: 6"
              />
            )}
          </Field>
          <Field label="Cada cuánto">
            {({ id }) => (
              <NativeSelect id={id} value={frequency} onChange={(event) => setFrequency(event.target.value as Frequency)}>
                {FREQUENCY_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </NativeSelect>
            )}
          </Field>
        </div>

        {ready && total && principal && total >= principal ? (
          <dl className="rounded-xl border border-hairline px-3.5">
            <KeyValue label={`${installments} cuotas ${FREQUENCY_PLURAL[frequency]} de`}>
              <Money cents={installmentCents} currency={currency} />
            </KeyValue>
            {isOwner ? (
              <KeyValue label="Ganancia del préstamo" className="border-t border-hairline">
                <Money cents={total - principal} currency={currency} />
              </KeyValue>
            ) : null}
          </dl>
        ) : null}

        {isOwner ? (
          <>
            <Field label="Vendedor" hint="Si lo diste vos, dejalo sin vendedor: no genera comisión.">
              {({ id, describedBy }) => (
                <NativeSelect id={id} aria-describedby={describedBy} value={sellerId} onChange={(event) => setSellerId(event.target.value)}>
                  <option value="">Sin vendedor (lo di yo)</option>
                  {sellers(data).map((seller) => (
                    <option key={seller.id} value={seller.id}>
                      {fullName(seller)}
                    </option>
                  ))}
                </NativeSelect>
              )}
            </Field>
            {sellerId && ready ? (
              <Field label="Comisión del vendedor" hint="Por defecto es la Cuota 1. Queda lista para pagar cuando el cliente la pague y te rindan esa plata.">
                {({ id, describedBy }) => (
                  <MoneyField
                    id={id}
                    describedBy={describedBy}
                    currency={currency}
                    valueCents={commissionCents ?? installmentCents}
                    onChangeCents={setCommissionCents}
                  />
                )}
              </Field>
            ) : null}
          </>
        ) : ready ? (
          <Notice tone="warning" title={`Esperando que ${ownerName} lo apruebe`}>
            Hasta que lo apruebe no se cobra nada. Si lo aprueba, tu comisión es {formatMoney(installmentCents, currency)} (la Cuota 1).
          </Notice>
        ) : null}
      </div>
    </BottomSheet>
  );
}
