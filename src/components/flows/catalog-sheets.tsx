"use client";

import { Check, ImagePlus, MessageCircle, Minus, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Money } from "@/components/money/money";
import { MoneyField } from "@/components/money/money-field";
import { Notice } from "@/components/shared/bits";
import { Field, NativeSelect, Segmented, TextArea, TextInput } from "@/components/shared/fields";
import { BottomSheet } from "@/components/shared/sheet";
import { useSheetValue } from "@/components/shared/use-sheet-value";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { planInstallmentCents } from "@/lib/business-rules";
import { absoluteUrl, resizeImage } from "@/lib/browser";
import { formatDni } from "@/lib/codes";
import { formatDateTime } from "@/lib/dates";
import { handleResult } from "@/lib/feedback";
import { CATEGORY_LABEL, FREQUENCY_OPTIONS, IDENTIFIER_LABELS } from "@/lib/labels";
import { formatMoney } from "@/lib/money";
import { accessMessage, openWhatsapp, whatsappUrl } from "@/lib/whatsapp";
import type { PlanInput } from "@/store/commands";
import { demoActions, useBrand, useDemoData, useSession } from "@/store/demo-store";
import { teamMember } from "@/store/selectors";
import { ui, useUi } from "@/store/ui-store";
import type { Currency, Customer, Frequency, ProductCategory } from "@/types/domain";

// ---------------------------------------------------------------------------------------------
// Cliente nuevo
// ---------------------------------------------------------------------------------------------

export function CustomerFormSheet() {
  const { open, session } = useSheetValue(useUi((s) => s.customerForm));
  return <CustomerFlow key={session} open={open} />;
}

function CustomerFlow({ open }: { open: boolean }) {
  const router = useRouter();
  const brand = useBrand();
  const session = useSession();
  const [form, setForm] = useState({ firstName: "", lastName: "", dni: "", phone: "", address: "", notes: "" });
  const [created, setCreated] = useState<Customer | null>(null);
  const close = () => ui.hide("customerForm");
  const set = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((current) => ({ ...current, [key]: event.target.value }));
  const base = session?.role === "owner" ? "/admin" : "/vendedor";

  if (created) {
    return (
      <BottomSheet
        open={open}
        onOpenChange={(next) => !next && close()}
        title={`${created.firstName} ya es cliente`}
        footer={
          <div className="flex flex-col gap-2">
            <Button variant="whatsapp"
              size="lg"
              block
              onClick={() =>
                openWhatsapp(
                  whatsappUrl(
                    created.phone,
                    accessMessage({
                      brand,
                      customerFirstName: created.firstName,
                      dni: created.dni,
                      pin: created.pin,
                      portalUrl: absoluteUrl("/login"),
                    }),
                    brand,
                  ),
                )
              }
            >
              <MessageCircle aria-hidden />
              Mandarle el acceso por WhatsApp
            </Button>
            <Button
              variant="secondary"
              block
              onClick={() => {
                close();
                router.push(`${base}/clientes/${created.id}`);
              }}
            >
              Ver su ficha
            </Button>
          </div>
        }
      >
        <div className="flex flex-col items-center pt-2 text-center">
          <span className="grid size-16 animate-rise place-items-center rounded-full bg-success text-on-success">
            <Check className="size-9" strokeWidth={2.75} aria-hidden />
          </span>
          <p className="mt-4 text-[0.9375rem] text-fg-muted">Su código para entrar a ver sus cuotas</p>
          <p className="mt-1 font-mono text-[2.5rem] leading-none font-bold tracking-[0.12em] text-fg">{created.pin}</p>
          <p className="mt-3 max-w-xs text-[0.9375rem] leading-snug text-fg-muted">
            Entra con su DNI ({formatDni(created.dni)}) y este código. Mandáselo por WhatsApp para que no lo pierda.
          </p>
        </div>
      </BottomSheet>
    );
  }

  return (
    <BottomSheet
      open={open}
      onOpenChange={(next) => !next && close()}
      title="Cliente nuevo"
      tall
      footer={
        <Button
          size="lg"
          block
          onClick={() => {
            const result = demoActions.createCustomer({
              firstName: form.firstName,
              lastName: form.lastName,
              dni: form.dni,
              phone: form.phone,
              address: form.address || null,
              notes: form.notes || null,
            });
            if (handleResult(result, null)) setCreated(result.customer);
          }}
        >
          Guardar cliente
        </Button>
      }
    >
      <div className="flex flex-col gap-5">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Nombre">{({ id }) => <TextInput id={id} value={form.firstName} onChange={set("firstName")} autoComplete="off" autoCapitalize="words" />}</Field>
          <Field label="Apellido">{({ id }) => <TextInput id={id} value={form.lastName} onChange={set("lastName")} autoComplete="off" autoCapitalize="words" />}</Field>
        </div>
        <Field label="DNI" hint="Solo los números. Con el DNI entra a ver sus cuotas.">
          {({ id, describedBy }) => (
            <TextInput id={id} aria-describedby={describedBy} inputMode="numeric" value={form.dni} onChange={set("dni")} placeholder="30123456" autoComplete="off" />
          )}
        </Field>
        <Field label="Celular (WhatsApp)" hint="Con código de área, sin 0 y sin 15.">
          {({ id, describedBy }) => (
            <TextInput id={id} aria-describedby={describedBy} inputMode="tel" value={form.phone} onChange={set("phone")} placeholder="2323 412345" autoComplete="off" />
          )}
        </Field>
        <Field label="Dirección" optional>
          {({ id }) => <TextInput id={id} value={form.address} onChange={set("address")} autoComplete="off" />}
        </Field>
        <Field label="Notas" optional hint="Ej.: cobra el día 5, prefiere que lo llamen.">
          {({ id, describedBy }) => <TextArea id={id} aria-describedby={describedBy} value={form.notes} onChange={set("notes")} />}
        </Field>
      </div>
    </BottomSheet>
  );
}

// ---------------------------------------------------------------------------------------------
// Producto: alta, edición, planes y stock (solo el dueño)
// ---------------------------------------------------------------------------------------------

export function ProductSheet() {
  const { open, value, session } = useSheetValue(useUi((s) => s.product));
  if (!value) return null;
  return <ProductFlow key={session} productId={value.id} open={open} />;
}

interface PlanDraft {
  key: string;
  id?: string;
  down: number | null;
  total: number | null;
  count: string;
  frequency: Frequency;
}

let planKey = 0;
function emptyPlan(): PlanDraft {
  planKey += 1;
  return { key: `new-${planKey}`, down: null, total: null, count: "", frequency: "monthly" };
}

function ProductFlow({ productId, open }: { productId: string | null; open: boolean }) {
  const data = useDemoData();
  const product = productId ? data.products.find((p) => p.id === productId) : undefined;
  const close = () => ui.hide("product");

  const [name, setName] = useState(product?.name ?? "");
  const [category, setCategory] = useState<ProductCategory>(product?.category ?? "electrodomestico");
  const [currency, setCurrency] = useState<Currency>(product?.currency ?? "ARS");
  const [identifierLabel, setIdentifierLabel] = useState(product?.identifierLabel ?? "");
  const [identifier, setIdentifier] = useState(product?.identifier ?? "");
  const [cost, setCost] = useState<number | null>(product?.costCents ?? null);
  const [stock, setStock] = useState(product ? "" : "1");
  const [active, setActive] = useState(product?.active ?? true);
  const [description, setDescription] = useState(product?.description ?? "");
  const [image, setImage] = useState<string | null>(product?.imageDataUrl ?? null);
  const [plans, setPlans] = useState<PlanDraft[]>(() => {
    const existing = product ? data.plans.filter((p) => p.productId === product.id) : [];
    return existing.length
      ? existing.map((p) => ({
          key: p.id,
          id: p.id,
          down: p.downPaymentCents || null,
          total: p.totalCents,
          count: String(p.installmentsCount),
          frequency: p.frequency,
        }))
      : [emptyPlan()];
  });
  const [stockNote, setStockNote] = useState("");
  // Ya se guardó: un segundo toque mientras la hoja se cierra no crea otro producto.
  const [sent, setSent] = useState(false);

  const updatePlan = (key: string, patch: Partial<PlanDraft>) =>
    setPlans((current) => current.map((plan) => (plan.key === key ? { ...plan, ...patch } : plan)));
  const hasOperations = product ? data.operations.some((o) => o.productId === product.id) : false;
  const movements = product
    ? data.stockMovements
        .filter((m) => m.productId === product.id)
        .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
        .slice(0, 6)
    : [];

  const save = () => {
    if (sent) return;
    const planInputs: PlanInput[] = plans
      .filter((plan) => plan.total || plan.count)
      .map((plan) => ({
        id: plan.id,
        downPaymentCents: plan.down ?? 0,
        totalCents: plan.total ?? 0,
        installmentsCount: Number(plan.count) || 0,
        frequency: plan.frequency,
      }));
    const input = {
      name,
      category,
      currency,
      identifierLabel: identifierLabel || null,
      identifier: identifier.trim() || null,
      costCents: cost ?? 0,
      imageDataUrl: image,
      description: description.trim() || null,
      active,
      plans: planInputs,
    };
    const result = product
      ? demoActions.updateProduct({ ...input, id: product.id })
      : demoActions.createProduct({ ...input, initialStock: Number(stock) || 0 });
    if (handleResult(result, product ? "Producto actualizado" : `${name.trim()} ya está en el catálogo`)) {
      setSent(true);
      close();
    }
  };

  const adjust = (delta: number) => {
    if (!product) return;
    const result = demoActions.adjustStock({ productId: product.id, delta, note: stockNote.trim() || null });
    if (handleResult(result, null)) {
      toast.success(`Stock de ${product.name}: ${result.product.stock}`);
      setStockNote("");
    }
  };

  return (
    <BottomSheet
      open={open}
      onOpenChange={(next) => !next && close()}
      title={product ? "Editar producto" : "Producto nuevo"}
      tall
      footer={
        <Button size="lg" block disabled={sent} onClick={save}>
          {product ? "Guardar cambios" : "Agregar al catálogo"}
        </Button>
      }
    >
      <div className="flex flex-col gap-5">
        <Field label="Nombre">
          {({ id }) => <TextInput id={id} value={name} onChange={(event) => setName(event.target.value)} placeholder="Ej.: Lavarropas Drean 7 kg" autoComplete="off" />}
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Rubro">
            {({ id }) => (
              <NativeSelect id={id} value={category} onChange={(event) => setCategory(event.target.value as ProductCategory)}>
                {(Object.keys(CATEGORY_LABEL) as ProductCategory[]).map((key) => (
                  <option key={key} value={key}>
                    {CATEGORY_LABEL[key]}
                  </option>
                ))}
              </NativeSelect>
            )}
          </Field>
          <div>
            <p className="mb-1.5 text-[0.9375rem] font-semibold text-fg">Moneda</p>
            <Segmented
              ariaLabel="Moneda del producto"
              value={currency}
              onChange={setCurrency}
              options={[
                { value: "ARS", label: "Pesos", disabled: hasOperations && currency !== "ARS" },
                { value: "USD", label: "Dólares", disabled: hasOperations && currency !== "USD" },
              ]}
            />
          </div>
        </div>
        {hasOperations ? (
          <p className="-mt-3 text-[0.875rem] text-fg-muted">La moneda no se puede cambiar porque ya hay ventas de este producto.</p>
        ) : null}

        <Field label="Costo de compra" hint="Solo lo ves vos. Los vendedores no lo ven nunca.">
          {({ id, describedBy }) => <MoneyField id={id} describedBy={describedBy} currency={currency} valueCents={cost} onChangeCents={setCost} />}
        </Field>

        <div className="grid grid-cols-2 items-end gap-3">
          <Field label="Patente, IMEI o serie" optional>
            {({ id }) => (
              <NativeSelect id={id} value={identifierLabel} onChange={(event) => setIdentifierLabel(event.target.value)}>
                <option value="">No lleva</option>
                {IDENTIFIER_LABELS.map((label) => (
                  <option key={label} value={label}>
                    {label}
                  </option>
                ))}
              </NativeSelect>
            )}
          </Field>
          <Field label="Número">
            {({ id }) => (
              <TextInput id={id} value={identifier} onChange={(event) => setIdentifier(event.target.value)} disabled={!identifierLabel} className="font-mono" autoComplete="off" />
            )}
          </Field>
        </div>

        {product ? (
          <section className="rounded-xl border border-hairline p-3.5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-[0.9375rem] font-semibold text-fg">Stock</h3>
                <p className="text-[0.875rem] text-fg-muted">Las ventas lo descuentan solas.</p>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="secondary" size="icon" aria-label="Sacar una unidad" disabled={product.stock < 1} onClick={() => adjust(-1)}>
                  <Minus aria-hidden />
                </Button>
                <span className="num w-10 text-center text-2xl font-bold text-fg" aria-live="polite">
                  {product.stock}
                </span>
                <Button variant="secondary" size="icon" aria-label="Sumar una unidad" onClick={() => adjust(1)}>
                  <Plus aria-hidden />
                </Button>
              </div>
            </div>
            <TextInput
              className="mt-3 placeholder:text-[0.875rem]"
              value={stockNote}
              onChange={(event) => setStockNote(event.target.value)}
              placeholder="Por qué cambiás el stock (opcional)"
              aria-label="Por qué cambiás el stock"
              autoComplete="off"
            />
            {movements.length > 0 ? (
              <ul className="mt-3 divide-y divide-hairline border-t border-hairline">
                {movements.map((movement) => (
                  <li key={movement.id} className="flex items-baseline justify-between gap-3 py-2 text-[0.875rem]">
                    <span className="min-w-0 text-fg-muted">
                      <span className="text-fg">{movement.note ?? (movement.reason === "alta" ? "Stock inicial" : "Ajuste")}</span>
                      <span className="block">
                        {formatDateTime(movement.createdAt)} h · {teamMember(data, movement.actorId)?.firstName ?? "—"}
                      </span>
                    </span>
                    <span className="num shrink-0 font-semibold text-fg">
                      {movement.delta > 0 ? `+${movement.delta}` : movement.delta} → {movement.stockAfter}
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        ) : (
          <Field label="Unidades en stock">
            {({ id }) => (
              <TextInput id={id} inputMode="numeric" value={stock} onChange={(event) => setStock(event.target.value.replace(/\D/g, "").slice(0, 4))} />
            )}
          </Field>
        )}

        <section>
          <h3 className="text-[0.9375rem] font-semibold text-fg">Planes de cuotas</h3>
          <p className="mt-0.5 text-[0.875rem] text-fg-muted">Los armás vos, a mano. Poné el precio total final que paga el cliente.</p>
          <div className="mt-3 flex flex-col gap-3">
            {plans.map((plan, index) => {
              const count = Number(plan.count) || 0;
              const installment = plan.total && count > 0 ? planInstallmentCents({ totalCents: plan.total, downPaymentCents: plan.down ?? 0, installmentsCount: count }) : 0;
              return (
                <div key={plan.key} className="rounded-xl border border-hairline p-3.5">
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-[0.9375rem] font-semibold text-fg">Plan {index + 1}</p>
                    {plans.length > 1 ? (
                      <Button variant="danger" size="sm" onClick={() => setPlans((current) => current.filter((p) => p.key !== plan.key))}>
                        <Trash2 aria-hidden />
                        Quitar
                      </Button>
                    ) : null}
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Precio total final" hint="Incluye la entrega si tiene" className="col-span-2">
                      {({ id, describedBy }) => <MoneyField id={id} describedBy={describedBy} currency={currency} valueCents={plan.total} onChangeCents={(total) => updatePlan(plan.key, { total })} />}
                    </Field>
                    <Field label="Entrega inicial" optional className="col-span-2">
                      {({ id }) => <MoneyField id={id} currency={currency} valueCents={plan.down} onChangeCents={(down) => updatePlan(plan.key, { down })} />}
                    </Field>
                    <Field label="Cuotas">
                      {({ id }) => (
                        <TextInput id={id} inputMode="numeric" value={plan.count} onChange={(event) => updatePlan(plan.key, { count: event.target.value.replace(/\D/g, "").slice(0, 3) })} placeholder="Ej.: 6" />
                      )}
                    </Field>
                    <Field label="Cada cuánto">
                      {({ id }) => (
                        <NativeSelect id={id} value={plan.frequency} onChange={(event) => updatePlan(plan.key, { frequency: event.target.value as Frequency })}>
                          {FREQUENCY_OPTIONS.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </NativeSelect>
                      )}
                    </Field>
                  </div>
                  {installment > 0 && plan.total ? (
                    <p className="mt-3 text-[0.9375rem] text-fg-muted">
                      Cuota de <strong className="text-fg">{formatMoney(installment, currency)}</strong>
                      {cost !== null ? (
                        <>
                          {" "}
                          · ganancia <Money cents={plan.total - cost} currency={currency} className="font-semibold text-fg" />
                        </>
                      ) : null}
                    </p>
                  ) : null}
                </div>
              );
            })}
          </div>
          <Button variant="secondary" block className="mt-3" onClick={() => setPlans((current) => [...current, emptyPlan()])}>
            <Plus aria-hidden />
            Agregar otro plan
          </Button>
        </section>

        <Field label="Descripción" optional>
          {({ id }) => <TextArea id={id} value={description} onChange={(event) => setDescription(event.target.value)} />}
        </Field>

        <div className="flex items-center gap-3">
          {image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={image} alt="" className="size-16 shrink-0 rounded-xl border border-hairline object-cover" />
          ) : null}
          <label className="flex h-12 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-line text-base font-semibold text-fg hover:bg-field">
            <ImagePlus className="size-5" aria-hidden />
            {image ? "Cambiar la foto" : "Agregar una foto"}
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={async (event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                try {
                  setImage(await resizeImage(file));
                } catch {
                  toast.error("No se pudo leer esa foto. Probá con otra.");
                }
              }}
            />
          </label>
          {image ? (
            <Button variant="ghost" onClick={() => setImage(null)}>
              Quitar
            </Button>
          ) : null}
        </div>

        <div className="flex items-center gap-3 rounded-xl border border-hairline px-3.5 py-3">
          <label htmlFor="product-active" className="min-w-0 flex-1">
            <span className="block text-[0.9375rem] font-semibold text-fg">A la venta</span>
            <span className="block text-[0.875rem] text-fg-muted">
              {active ? "Los vendedores lo ven en su catálogo." : "Pausado: no aparece en el catálogo de los vendedores."}
            </span>
          </label>
          <Switch id="product-active" checked={active} onCheckedChange={setActive} />
        </div>

        {!product ? (
          <Notice tone="neutral">Después lo podés editar, cambiarle los planes y ajustar el stock cuando quieras.</Notice>
        ) : null}
      </div>
    </BottomSheet>
  );
}
