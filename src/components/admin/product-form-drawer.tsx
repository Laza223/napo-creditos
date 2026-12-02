"use client";

import { Camera, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { CATEGORY_SINGULAR, ProductThumb } from "@/components/shared/bits";
import { Field, FormDrawer, Segmented } from "@/components/shared/form-drawer";
import { MoneyInput } from "@/components/shared/money-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { FREQUENCY_LABEL, planInstallmentCents } from "@/lib/business-rules";
import { handleResult } from "@/lib/feedback";
import { formatMoney } from "@/lib/money";
import type { PlanInput } from "@/store/commands";
import { demoActions, useDemoData } from "@/store/demo-store";
import type { Currency, Frequency, ProductCategory } from "@/types/domain";

const IDENTIFIER_LABELS = ["IMEI", "Patente", "Nº de chasis", "Nº de serie"] as const;

type PlanDraft = { key: string; id?: string; down: number | null; count: number; total: number | null; frequency: Frequency };

/** Achica una foto a ~480px en JPEG para que entre en el celular sin pesar. */
async function resizeImage(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 480 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.72);
}

let planKey = 0;
const newPlan = (): PlanDraft => ({ key: `p${(planKey += 1)}`, down: null, count: 6, total: null, frequency: "weekly" });

export function ProductFormDrawer({ productId, open, onClose }: { productId: string | null; open: boolean; onClose: () => void }) {
  if (!open) return null;
  return <ProductForm key={productId ?? "new"} productId={productId} onClose={onClose} />;
}

function ProductForm({ productId, onClose }: { productId: string | null; onClose: () => void }) {
  const data = useDemoData();
  const product = productId ? data.products.find((p) => p.id === productId) : undefined;
  const existingPlans = product ? data.plans.filter((p) => p.productId === product.id) : [];

  const [name, setName] = useState(product?.name ?? "");
  const [category, setCategory] = useState<ProductCategory>(product?.category ?? "celular");
  const [currency, setCurrency] = useState<Currency>(product?.currency ?? "ARS");
  const [identifierLabel, setIdentifierLabel] = useState(product?.identifierLabel ?? "IMEI");
  const [identifier, setIdentifier] = useState(product?.identifier ?? "");
  const [cost, setCost] = useState<number | null>(product?.costCents ?? null);
  const [stock, setStock] = useState("1");
  const [description, setDescription] = useState(product?.description ?? "");
  const [image, setImage] = useState<string | null>(product?.imageDataUrl ?? null);
  const [active, setActive] = useState(product?.active ?? true);
  const [plans, setPlans] = useState<PlanDraft[]>(
    existingPlans.length
      ? existingPlans.map((p) => ({
          key: p.id,
          id: p.id,
          down: p.downPaymentCents || null,
          count: p.installmentsCount,
          total: p.totalCents,
          frequency: p.frequency,
        }))
      : [newPlan()],
  );

  const updatePlan = (key: string, patch: Partial<PlanDraft>) =>
    setPlans((list) => list.map((plan) => (plan.key === key ? { ...plan, ...patch } : plan)));

  function submit() {
    const planInputs: PlanInput[] = plans.map((p) => ({
      id: p.id,
      downPaymentCents: p.down ?? 0,
      installmentsCount: p.count,
      totalCents: p.total ?? 0,
      frequency: p.frequency,
    }));
    const input = {
      name,
      category,
      currency,
      identifierLabel: identifier ? identifierLabel : null,
      identifier: identifier || null,
      costCents: cost ?? 0,
      imageDataUrl: image,
      description: description || null,
      active,
      plans: planInputs,
    };
    const ok = product
      ? handleResult(demoActions.updateProduct({ ...input, id: product.id }), "Producto actualizado")
      : handleResult(demoActions.createProduct({ ...input, initialStock: Number(stock) || 0 }), (r) => `${r.product.name} cargado al catálogo`);
    if (ok) onClose();
  }

  return (
    <FormDrawer
      open
      onOpenChange={(next) => (next ? null : onClose())}
      title={product ? "Editar producto" : "Nuevo producto"}
      description="El costo solo lo ves vos. Los vendedores ven foto, stock y planes."
      footer={
        <Button size="xl" className="w-full" onClick={submit}>
          {product ? "Guardar cambios" : "Cargar producto"}
        </Button>
      }
    >
      <div className="grid gap-5">
        <div className="flex items-center gap-4">
          <ProductThumb category={category} imageDataUrl={image} name={name || "Producto"} className="size-20 shrink-0" />
          <div className="grid gap-2">
            <label className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-lg border border-line bg-surface px-4 text-[15px] font-medium text-ink hover:bg-field">
              <Camera className="size-4" /> {image ? "Cambiar foto" : "Sacar o subir foto"}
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
                    toast.error("No pudimos leer esa foto. Probá con otra.");
                  }
                }}
              />
            </label>
            {image ? (
              <Button variant="ghost" size="sm" onClick={() => setImage(null)}>
                Quitar foto
              </Button>
            ) : null}
          </div>
        </div>

        <Field label="Nombre" htmlFor="pf-name">
          <Input id="pf-name" value={name} onChange={(e) => setName(e.target.value)} placeholder='Ej.: Smart TV 55" 4K' />
        </Field>
        <Field label="Rubro">
          <Segmented<ProductCategory>
            ariaLabel="Rubro"
            value={category}
            onChange={setCategory}
            options={(Object.keys(CATEGORY_SINGULAR) as ProductCategory[]).map((c) => ({
              value: c,
              label: c === "electrodomestico" ? "Electro" : CATEGORY_SINGULAR[c],
            }))}
          />
        </Field>
        <Field label="Moneda">
          <Segmented<Currency>
            ariaLabel="Moneda"
            value={currency}
            onChange={setCurrency}
            options={[
              { value: "ARS", label: "Pesos (ARS)" },
              { value: "USD", label: "Dólares (USD)" },
            ]}
          />
        </Field>
        <Field label="Identificador (opcional)" hint="IMEI del celular, patente del vehículo o número de serie.">
          <div className="grid grid-cols-[auto_1fr] gap-2">
            <select
              value={identifierLabel}
              onChange={(e) => setIdentifierLabel(e.target.value)}
              className="h-12 rounded-lg border border-line bg-surface px-3 text-base text-ink"
              aria-label="Tipo de identificador"
            >
              {IDENTIFIER_LABELS.map((label) => (
                <option key={label}>{label}</option>
              ))}
            </select>
            <Input value={identifier} onChange={(e) => setIdentifier(e.target.value)} className="num" aria-label="Identificador" />
          </div>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Costo de compra" htmlFor="pf-cost">
            <MoneyInput id="pf-cost" currency={currency} valueCents={cost} onChangeCents={setCost} />
          </Field>
          {product ? (
            <Field label="Stock actual">
              <p className="num flex h-12 items-center rounded-lg bg-field px-3.5 text-lg font-semibold text-ink">{product.stock}</p>
            </Field>
          ) : (
            <Field label="Stock inicial" htmlFor="pf-stock">
              <Input id="pf-stock" inputMode="numeric" value={stock} onChange={(e) => setStock(e.target.value.replace(/\D/g, ""))} className="num" />
            </Field>
          )}
        </div>

        <section className="grid gap-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[15px] font-semibold text-ink">Planes de cuotas</h3>
            <Button variant="outline" size="sm" onClick={() => setPlans((list) => [...list, newPlan()])}>
              <Plus /> Agregar plan
            </Button>
          </div>
          {plans.map((plan, index) => {
            const cuota = plan.total ? planInstallmentCents({ totalCents: plan.total, downPaymentCents: plan.down ?? 0, installmentsCount: plan.count }) : 0;
            return (
              <div key={plan.key} className="grid gap-3 rounded-2xl bg-surface p-4 shadow-card">
                <div className="flex items-center justify-between">
                  <p className="font-semibold text-ink">Plan {index + 1}</p>
                  {plans.length > 1 ? (
                    <Button variant="ghost" size="icon-sm" aria-label="Quitar plan" onClick={() => setPlans((list) => list.filter((p) => p.key !== plan.key))}>
                      <Trash2 className="size-4" />
                    </Button>
                  ) : null}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Entrega (opcional)">
                    <MoneyInput currency={currency} valueCents={plan.down} onChangeCents={(v) => updatePlan(plan.key, { down: v })} />
                  </Field>
                  <Field label="Precio final financiado">
                    <MoneyInput currency={currency} valueCents={plan.total} onChangeCents={(v) => updatePlan(plan.key, { total: v })} />
                  </Field>
                  <Field label="Cuotas">
                    <Input
                      inputMode="numeric"
                      value={plan.count}
                      onChange={(e) => updatePlan(plan.key, { count: Math.max(1, Number(e.target.value.replace(/\D/g, "")) || 1) })}
                      className="num"
                    />
                  </Field>
                  <Field label="Frecuencia">
                    <select
                      value={plan.frequency}
                      onChange={(e) => updatePlan(plan.key, { frequency: e.target.value as Frequency })}
                      className="h-12 w-full rounded-lg border border-line bg-surface px-3 text-base text-ink"
                    >
                      {(Object.keys(FREQUENCY_LABEL) as Frequency[]).map((f) => (
                        <option key={f} value={f}>
                          {FREQUENCY_LABEL[f]}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>
                {plan.total ? (
                  <p className="rounded-lg bg-field px-3 py-2 text-sm text-fg-muted">
                    Cuota de <span className="num font-semibold text-ink">{formatMoney(cuota, currency)}</span>
                    {cost !== null ? (
                      <>
                        {" "}
                        · ganancia estimada{" "}
                        <span className="num font-semibold text-success-text">{formatMoney(plan.total - cost, currency)}</span>
                      </>
                    ) : null}
                  </p>
                ) : null}
              </div>
            );
          })}
        </section>

        <Field label="Descripción (opcional)" htmlFor="pf-desc">
          <Textarea id="pf-desc" value={description} onChange={(e) => setDescription(e.target.value)} />
        </Field>
        <label className="flex items-center justify-between gap-3 rounded-2xl bg-surface p-4 shadow-card">
          <span>
            <span className="block font-semibold text-ink">Visible para los vendedores</span>
            <span className="block text-sm text-fg-muted">Si lo apagás, no aparece en el catálogo en vivo.</span>
          </span>
          <Switch checked={active} onCheckedChange={setActive} />
        </label>
      </div>
    </FormDrawer>
  );
}
