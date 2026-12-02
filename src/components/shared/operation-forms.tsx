"use client";

import { Check, Minus, Plus, Send, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { CopyButton, ProductThumb, SearchInput, WhatsAppButton } from "@/components/shared/bits";
import { Field, FormDrawer, Segmented } from "@/components/shared/form-drawer";
import { MoneyInput } from "@/components/shared/money-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  FREQUENCY_LABEL,
  FREQUENCY_PLURAL,
  planInstallmentCents,
  splitInstallments,
} from "@/lib/business-rules";
import { formatDni } from "@/lib/codes";
import { handleResult } from "@/lib/feedback";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import { accessMessage, whatsappUrl } from "@/lib/whatsapp";
import type { CustomerInput } from "@/store/commands";
import { demoActions, useDemoData, useSession } from "@/store/demo-store";
import { fullName, matchesQuery, sellers } from "@/store/selectors";
import { useUi } from "@/store/ui-store";
import type { Currency, Customer, Frequency, PaymentMethod } from "@/types/domain";

const EMPTY_CUSTOMER: CustomerInput = { firstName: "", lastName: "", dni: "", phone: "", address: null, notes: null };

function CustomerFields({
  value,
  onChange,
  idPrefix,
}: {
  value: CustomerInput;
  onChange: (value: CustomerInput) => void;
  idPrefix: string;
}) {
  const set = (patch: Partial<CustomerInput>) => onChange({ ...value, ...patch });
  return (
    <div className="grid gap-4">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Nombre" htmlFor={`${idPrefix}-first`}>
          <Input id={`${idPrefix}-first`} value={value.firstName} onChange={(e) => set({ firstName: e.target.value })} autoComplete="off" />
        </Field>
        <Field label="Apellido" htmlFor={`${idPrefix}-last`}>
          <Input id={`${idPrefix}-last`} value={value.lastName} onChange={(e) => set({ lastName: e.target.value })} autoComplete="off" />
        </Field>
      </div>
      <Field label="DNI" htmlFor={`${idPrefix}-dni`}>
        <Input
          id={`${idPrefix}-dni`}
          inputMode="numeric"
          value={formatDni(value.dni)}
          onChange={(e) => set({ dni: e.target.value.replace(/\D/g, "").slice(0, 8) })}
          className="num"
          autoComplete="off"
        />
      </Field>
      <Field label="Celular (WhatsApp)" htmlFor={`${idPrefix}-phone`} hint="Con código de área, sin 0 y sin 15. Ej.: 2323 412345">
        <Input
          id={`${idPrefix}-phone`}
          inputMode="tel"
          value={value.phone}
          onChange={(e) => set({ phone: e.target.value })}
          className="num"
          autoComplete="off"
        />
      </Field>
      <Field label="Dirección (opcional)" htmlFor={`${idPrefix}-address`}>
        <Input id={`${idPrefix}-address`} value={value.address ?? ""} onChange={(e) => set({ address: e.target.value })} />
      </Field>
    </div>
  );
}

/** Pantalla de cliente recién creado: PIN grande + envío del acceso por WhatsApp. */
function CustomerCreated({ customer, onDone }: { customer: Customer; onDone: () => void }) {
  const data = useDemoData();
  const portalUrl = typeof window === "undefined" ? "/login" : `${window.location.origin}/login`;
  const message = accessMessage({ brand: data.brand, customerFirstName: customer.firstName, dni: customer.dni, pin: customer.pin, portalUrl });
  return (
    <div className="grid gap-4">
      <div className="flex flex-col items-center rounded-2xl bg-surface p-6 text-center shadow-card">
        <span className="flex size-12 items-center justify-center rounded-full bg-success-tint text-success-text">
          <Check className="size-6" />
        </span>
        <p className="mt-3 font-display text-lg font-semibold text-ink">{fullName(customer)} ya es cliente</p>
        <p className="mt-1 text-[15px] text-fg-muted">Su código para entrar a ver sus cuotas es:</p>
        <p className="num mt-3 font-display text-4xl font-semibold tracking-[0.25em] text-ink">{customer.pin}</p>
      </div>
      <WhatsAppButton url={whatsappUrl(customer.phone, message, data.brand)} size="xl" variant="default" className="w-full">
        Enviar acceso por WhatsApp
      </WhatsAppButton>
      <CopyButton text={customer.pin} label="Copiar código" copiedMessage="Código copiado" size="lg" className="w-full" />
      <Button variant="ghost" size="lg" onClick={onDone}>
        Listo
      </Button>
    </div>
  );
}

export function CustomerFormDrawer() {
  const open = useUi((s) => s.customerFormOpen);
  const close = useUi((s) => s.closeCustomerForm);
  const [value, setValue] = useState<CustomerInput>(EMPTY_CUSTOMER);
  const [created, setCreated] = useState<Customer | null>(null);

  function reset() {
    setValue(EMPTY_CUSTOMER);
    setCreated(null);
    close();
  }

  return (
    <FormDrawer
      open={open}
      onOpenChange={(next) => (next ? null : reset())}
      title={created ? "Cliente creado" : "Nuevo cliente"}
      description={created ? undefined : "Se genera un código de 6 números para que vea sus cuotas."}
      footer={
        created ? null : (
          <Button
            size="xl"
            className="w-full"
            onClick={() => {
              const result = demoActions.createCustomer(value);
              if (handleResult(result, null)) setCreated(result.customer);
            }}
          >
            <UserPlus /> Crear cliente
          </Button>
        )
      }
    >
      {created ? <CustomerCreated customer={created} onDone={reset} /> : <CustomerFields value={value} onChange={setValue} idPrefix="nc" />}
    </FormDrawer>
  );
}

/** Elegir un cliente existente (buscador) o cargar uno nuevo en el momento. */
function CustomerPicker({
  customerId,
  onSelect,
  newCustomer,
  onNewCustomer,
}: {
  customerId: string | null;
  onSelect: (id: string | null) => void;
  newCustomer: CustomerInput | null;
  onNewCustomer: (value: CustomerInput | null) => void;
}) {
  const data = useDemoData();
  const [query, setQuery] = useState("");
  const selected = customerId ? data.customers.find((c) => c.id === customerId) : undefined;
  const results = useMemo(
    () => data.customers.filter((c) => matchesQuery(c, query)).slice(0, query ? 8 : 4),
    [data.customers, query],
  );

  if (newCustomer) {
    return (
      <div className="grid gap-3 rounded-2xl bg-surface p-4 shadow-card">
        <div className="flex items-center justify-between">
          <p className="font-semibold text-ink">Cliente nuevo</p>
          <Button variant="ghost" size="sm" onClick={() => onNewCustomer(null)}>
            Elegir uno existente
          </Button>
        </div>
        <CustomerFields value={newCustomer} onChange={onNewCustomer} idPrefix="op-nc" />
      </div>
    );
  }

  if (selected) {
    return (
      <div className="flex items-center gap-3 rounded-2xl bg-surface p-4 shadow-card">
        <span className="flex size-11 items-center justify-center rounded-full bg-ink font-display font-semibold text-on-ink">
          {selected.firstName.charAt(0)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-ink">{fullName(selected)}</p>
          <p className="num text-sm text-fg-muted">DNI {formatDni(selected.dni)}</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => onSelect(null)}>
          Cambiar
        </Button>
      </div>
    );
  }

  return (
    <div className="grid gap-2">
      <SearchInput value={query} onChange={setQuery} />
      <ul className="grid gap-1.5">
        {results.map((customer) => (
          <li key={customer.id}>
            <button
              type="button"
              onClick={() => onSelect(customer.id)}
              className="flex w-full items-center gap-3 rounded-xl bg-surface px-4 py-3 text-left shadow-card hover:ring-1 hover:ring-focus"
            >
              <span className="min-w-0 flex-1">
                <span className="block font-medium text-ink">{fullName(customer)}</span>
                <span className="num block text-sm text-fg-muted">DNI {formatDni(customer.dni)}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <Button variant="outline" onClick={() => onNewCustomer(EMPTY_CUSTOMER)}>
        <UserPlus /> Cargar cliente nuevo
      </Button>
    </div>
  );
}

function resolveCustomer(customerId: string | null, newCustomer: CustomerInput | null): string | null {
  if (newCustomer) {
    const result = demoActions.createCustomer(newCustomer);
    if (!handleResult(result, (r) => `Cliente ${fullName(r.customer)} creado · código ${r.customer.pin}`)) return null;
    return result.customer.id;
  }
  if (!customerId) {
    toast.error("Elegí a quién le vendés.");
    return null;
  }
  return customerId;
}

function SellerAssignment({
  sellerId,
  onSeller,
  commission,
  onCommission,
  defaultCommission,
  currency,
}: {
  sellerId: string | null;
  onSeller: (id: string | null) => void;
  commission: number | null;
  onCommission: (cents: number | null) => void;
  defaultCommission: number;
  currency: Currency;
}) {
  const data = useDemoData();
  const session = useSession();
  const isOwner = session?.role === "owner";
  if (!isOwner) {
    return (
      <div className="rounded-xl bg-surface px-4 py-3 text-[15px] text-fg-muted shadow-card">
        Tu comisión: <span className="num font-semibold text-ink">{formatMoney(defaultCommission, currency)}</span> (la
        Cuota 1). Se habilita cuando la Cuota 1 esté pagada y rendida.
      </div>
    );
  }
  return (
    <div className="grid gap-4">
      <Field label="Vendedor">
        <Segmented
          ariaLabel="Vendedor asignado"
          value={sellerId ?? "none"}
          onChange={(value) => onSeller(value === "none" ? null : value)}
          options={[{ value: "none", label: "Ninguno" }, ...sellers(data).map((s) => ({ value: s.id, label: s.firstName }))]}
        />
      </Field>
      {sellerId ? (
        <Field label="Comisión del vendedor" hint="Por defecto, el valor de la Cuota 1. Podés cambiarla.">
          <MoneyInput currency={currency} valueCents={commission ?? defaultCommission} onChangeCents={onCommission} ariaLabel="Comisión" />
        </Field>
      ) : null}
    </div>
  );
}

function PaymentMethodPicker({ value, onChange }: { value: PaymentMethod; onChange: (m: PaymentMethod) => void }) {
  const session = useSession();
  const options =
    session?.role === "owner"
      ? [
          { value: "cash" as const, label: "Efectivo" },
          { value: "transfer_owner" as const, label: "Transferencia" },
        ]
      : [
          { value: "cash" as const, label: "Efectivo" },
          { value: "transfer_collector" as const, label: "A mi cuenta" },
          { value: "transfer_owner" as const, label: "Al dueño" },
        ];
  return <Segmented ariaLabel="Medio de pago de la entrega" value={value} onChange={onChange} options={options} />;
}

// ---------------------------------------------------------------------------
// Venta financiada
// ---------------------------------------------------------------------------

export function SaleDrawer() {
  const draft = useUi((s) => s.saleDraft);
  const close = useUi((s) => s.closeSale);
  return draft ? <SaleForm key={`${draft.productId}-${draft.customerId}`} draft={draft} onClose={close} /> : null;
}

function SaleForm({ draft, onClose }: { draft: { productId?: string; customerId?: string }; onClose: () => void }) {
  const data = useDemoData();
  const session = useSession();
  const router = useRouter();
  const openReceipt = useUi((s) => s.openReceipt);
  const [productId, setProductId] = useState<string | null>(draft.productId ?? null);
  const [customerId, setCustomerId] = useState<string | null>(draft.customerId ?? null);
  const [newCustomer, setNewCustomer] = useState<CustomerInput | null>(null);
  const products = data.products.filter((p) => p.active && p.stock > 0);
  const product = productId ? data.products.find((p) => p.id === productId) : undefined;
  const plans = product ? data.plans.filter((p) => p.productId === product.id) : [];
  const [planId, setPlanId] = useState<string | null>(plans[0]?.id ?? null);
  const plan = plans.find((p) => p.id === planId) ?? plans[0];
  const [downMethod, setDownMethod] = useState<PaymentMethod>("cash");
  const [sellerId, setSellerId] = useState<string | null>(null);
  const [commission, setCommission] = useState<number | null>(null);
  const defaultCommission = plan ? planInstallmentCents(plan) : 0;

  function submit() {
    if (!product || !plan) {
      toast.error("Elegí el producto y el plan.");
      return;
    }
    const resolved = resolveCustomer(customerId, newCustomer);
    if (!resolved) return;
    const result = demoActions.createSale({
      customerId: resolved,
      productId: product.id,
      planId: plan.id,
      sellerId: session?.role === "owner" ? sellerId : null,
      commissionCents: session?.role === "owner" && sellerId ? (commission ?? defaultCommission) : null,
      downPaymentMethod: downMethod,
    });
    if (
      handleResult(
        result,
        (r) => `Venta ${r.operation.code} cargada`,
        `Quedan ${product.stock - 1} en stock de ${product.name}.`,
      )
    ) {
      onClose();
      if (result.downPayment) openReceipt(result.downPayment.payment.id);
      router.push(
        session?.role === "owner" ? `/admin/operaciones/${result.operation.id}` : `/vendedor/clientes/${resolved}`,
      );
    }
  }

  return (
    <FormDrawer
      open
      onOpenChange={(open) => (open ? null : onClose())}
      title="Nueva venta financiada"
      description="Nace activa y descuenta 1 del stock al confirmar."
      footer={
        <Button size="xl" className="w-full" onClick={submit} disabled={!product || !plan}>
          Confirmar venta
          {plan ? <span className="num font-normal opacity-80">· {formatMoney(plan.totalCents, product!.currency)}</span> : null}
        </Button>
      }
    >
      <div className="grid gap-6">
        <section className="grid gap-2.5">
          <h3 className="text-[15px] font-semibold text-ink">1. Producto</h3>
          {product ? (
            <div className="flex items-center gap-3 rounded-2xl bg-surface p-3 shadow-card">
              <ProductThumb category={product.category} imageDataUrl={product.imageDataUrl} name={product.name} className="size-14" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-ink">{product.name}</p>
                <p className="text-sm text-fg-muted">
                  Stock: <span className="num">{product.stock}</span>
                  {product.identifier ? ` · ${product.identifierLabel} ${product.identifier}` : ""}
                </p>
              </div>
              {!draft.productId ? (
                <Button variant="outline" size="sm" onClick={() => setProductId(null)}>
                  Cambiar
                </Button>
              ) : null}
            </div>
          ) : (
            <ul className="grid gap-1.5">
              {products.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setProductId(p.id);
                      setPlanId(data.plans.find((plan) => plan.productId === p.id)?.id ?? null);
                    }}
                    className="flex w-full items-center gap-3 rounded-xl bg-surface p-3 text-left shadow-card hover:ring-1 hover:ring-focus"
                  >
                    <ProductThumb category={p.category} imageDataUrl={p.imageDataUrl} name={p.name} className="size-12" />
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium text-ink">{p.name}</span>
                      <span className="block text-sm text-fg-muted">
                        Stock <span className="num">{p.stock}</span>
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {product ? (
          <section className="grid gap-2.5">
            <h3 className="text-[15px] font-semibold text-ink">2. Plan de cuotas</h3>
            <div className="grid gap-2" role="radiogroup" aria-label="Plan de cuotas">
              {plans.map((p) => {
                const selected = plan?.id === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setPlanId(p.id)}
                    className={cn(
                      "rounded-xl border bg-surface p-3.5 text-left transition-colors",
                      selected ? "border-ink ring-2 ring-ink" : "border-line hover:border-focus",
                    )}
                  >
                    <p className="font-semibold text-ink">
                      {p.downPaymentCents ? (
                        <>
                          Entrega <span className="num">{formatMoney(p.downPaymentCents, product.currency)}</span> +{" "}
                        </>
                      ) : null}
                      <span className="num">{p.installmentsCount}</span> cuotas {FREQUENCY_PLURAL[p.frequency]} de{" "}
                      <span className="num">{formatMoney(planInstallmentCents(p), product.currency)}</span>
                    </p>
                    <p className="num text-sm text-fg-muted">Total {formatMoney(p.totalCents, product.currency)}</p>
                  </button>
                );
              })}
            </div>
          </section>
        ) : null}

        <section className="grid gap-2.5">
          <h3 className="text-[15px] font-semibold text-ink">3. Cliente</h3>
          <CustomerPicker
            customerId={customerId}
            onSelect={setCustomerId}
            newCustomer={newCustomer}
            onNewCustomer={setNewCustomer}
          />
        </section>

        {plan && plan.downPaymentCents > 0 && product ? (
          <section className="grid gap-2.5">
            <h3 className="text-[15px] font-semibold text-ink">
              4. Entrega de <span className="num">{formatMoney(plan.downPaymentCents, product.currency)}</span>: ¿cómo la paga?
            </h3>
            <PaymentMethodPicker value={downMethod} onChange={setDownMethod} />
            <p className="text-sm text-fg-subtle">La entrega se cobra ahora y sale su recibo.</p>
          </section>
        ) : null}

        {product && plan ? (
          <SellerAssignment
            sellerId={sellerId}
            onSeller={setSellerId}
            commission={commission}
            onCommission={setCommission}
            defaultCommission={defaultCommission}
            currency={product.currency}
          />
        ) : null}
      </div>
    </FormDrawer>
  );
}

// ---------------------------------------------------------------------------
// Préstamo en efectivo
// ---------------------------------------------------------------------------

export function LoanDrawer() {
  const draft = useUi((s) => s.loanDraft);
  const close = useUi((s) => s.closeLoan);
  return draft ? <LoanForm key={draft.customerId ?? "new"} draft={draft} onClose={close} /> : null;
}

function Stepper({ value, onChange, min = 1, max = 60 }: { value: number; onChange: (n: number) => void; min?: number; max?: number }) {
  return (
    <div className="flex h-12 items-center rounded-xl border border-line bg-surface">
      <button
        type="button"
        onClick={() => onChange(Math.max(min, value - 1))}
        className="flex h-full w-12 items-center justify-center text-fg-muted hover:text-ink"
        aria-label="Una cuota menos"
      >
        <Minus className="size-5" />
      </button>
      <input
        inputMode="numeric"
        value={value}
        onChange={(e) => {
          const n = Number(e.target.value.replace(/\D/g, ""));
          if (n) onChange(Math.min(max, n));
        }}
        className="num w-full min-w-0 bg-transparent text-center text-lg font-semibold text-ink outline-none"
        aria-label="Cantidad de cuotas"
      />
      <button
        type="button"
        onClick={() => onChange(Math.min(max, value + 1))}
        className="flex h-full w-12 items-center justify-center text-fg-muted hover:text-ink"
        aria-label="Una cuota más"
      >
        <Plus className="size-5" />
      </button>
    </div>
  );
}

function LoanForm({ draft, onClose }: { draft: { customerId?: string }; onClose: () => void }) {
  const session = useSession();
  const router = useRouter();
  const isOwner = session?.role === "owner";
  const [customerId, setCustomerId] = useState<string | null>(draft.customerId ?? null);
  const [newCustomer, setNewCustomer] = useState<CustomerInput | null>(null);
  const [currency, setCurrency] = useState<Currency>("ARS");
  const [principal, setPrincipal] = useState<number | null>(null);
  const [total, setTotal] = useState<number | null>(null);
  const [count, setCount] = useState(6);
  const [frequency, setFrequency] = useState<Frequency>("weekly");
  const [sellerId, setSellerId] = useState<string | null>(null);
  const [commission, setCommission] = useState<number | null>(null);
  const [notes, setNotes] = useState("");

  const valid = Boolean(principal && total && total >= principal && count >= 1);
  const amounts = valid && total ? splitInstallments(total, count) : [];
  const firstAmount = amounts[0] ?? 0;
  const lastAmount = amounts[amounts.length - 1] ?? 0;

  function submit() {
    if (!valid || !principal || !total) return;
    const resolved = resolveCustomer(customerId, newCustomer);
    if (!resolved) return;
    const result = demoActions.createLoan({
      customerId: resolved,
      currency,
      principalCents: principal,
      totalCents: total,
      installmentsCount: count,
      frequency,
      sellerId: isOwner ? sellerId : null,
      commissionCents: isOwner && sellerId ? (commission ?? firstAmount) : null,
      notes,
    });
    if (
      handleResult(
        result,
        (r) => (r.operation.status === "pending_approval" ? "Solicitud enviada al dueño" : `Préstamo ${r.operation.code} activo`),
        isOwner ? undefined : "Cuando lo apruebe, empiezan a correr las cuotas.",
      )
    ) {
      onClose();
      router.push(isOwner ? `/admin/operaciones/${result.operation.id}` : `/vendedor/clientes/${resolved}`);
    }
  }

  return (
    <FormDrawer
      open
      onOpenChange={(open) => (open ? null : onClose())}
      title={isOwner ? "Nuevo préstamo en efectivo" : "Pedir préstamo en efectivo"}
      description={isOwner ? "Nace activo." : "Queda pendiente hasta que el dueño lo apruebe."}
      footer={
        <Button size="xl" className="w-full" onClick={submit} disabled={!valid}>
          <Send /> {isOwner ? "Crear y activar préstamo" : "Enviar solicitud al dueño"}
        </Button>
      }
    >
      <div className="grid gap-6">
        <section className="grid gap-2.5">
          <h3 className="text-[15px] font-semibold text-ink">1. Cliente</h3>
          <CustomerPicker customerId={customerId} onSelect={setCustomerId} newCustomer={newCustomer} onNewCustomer={setNewCustomer} />
        </section>
        <section className="grid gap-4">
          <h3 className="text-[15px] font-semibold text-ink">2. Plata y cuotas</h3>
          <Field label="Moneda">
            <Segmented
              ariaLabel="Moneda"
              value={currency}
              onChange={setCurrency}
              options={[
                { value: "ARS", label: "Pesos" },
                { value: "USD", label: "Dólares" },
              ]}
            />
          </Field>
          <Field label="Plata que se le entrega" htmlFor="loan-principal">
            <MoneyInput id="loan-principal" size="lg" currency={currency} valueCents={principal} onChangeCents={setPrincipal} />
          </Field>
          <Field
            label="Total a devolver"
            htmlFor="loan-total"
            hint={
              principal && total && total >= principal
                ? `Ganancia: ${formatMoney(total - principal, currency)} (${Math.round(((total - principal) / principal) * 100)}%)`
                : "Lo definís a mano."
            }
          >
            <MoneyInput id="loan-total" size="lg" currency={currency} valueCents={total} onChangeCents={setTotal} invalid={Boolean(principal && total && total < principal)} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Cuotas">
              <Stepper value={count} onChange={setCount} />
            </Field>
            <Field label="Frecuencia">
              <select
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as Frequency)}
                className="h-12 w-full rounded-xl border border-line bg-surface px-3 text-base text-ink outline-none focus-visible:border-focus"
              >
                {(Object.keys(FREQUENCY_LABEL) as Frequency[]).map((f) => (
                  <option key={f} value={f}>
                    {FREQUENCY_LABEL[f]}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          {valid ? (
            <p className="rounded-xl bg-ink px-4 py-3 text-[15px] text-on-ink">
              <span className="num">{count}</span> cuotas {FREQUENCY_PLURAL[frequency]} de{" "}
              <span className="num font-semibold">{formatMoney(firstAmount, currency)}</span>
              {lastAmount !== firstAmount ? (
                <span className="text-white/70">
                  {" "}
                  (la última de <span className="num">{formatMoney(lastAmount, currency)}</span>)
                </span>
              ) : null}
            </p>
          ) : null}
          <Field label="Nota para el dueño (opcional)" htmlFor="loan-notes">
            <Input id="loan-notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ej.: trabaja en el frigorífico" />
          </Field>
        </section>
        {valid ? (
          <SellerAssignment
            sellerId={sellerId}
            onSeller={setSellerId}
            commission={commission}
            onCommission={setCommission}
            defaultCommission={firstAmount}
            currency={currency}
          />
        ) : null}
      </div>
    </FormDrawer>
  );
}

/** Todos los drawers de operaciones, para montar una vez por portal. */
export function OperationDrawers() {
  return (
    <>
      <CustomerFormDrawer />
      <SaleDrawer />
      <LoanDrawer />
    </>
  );
}
