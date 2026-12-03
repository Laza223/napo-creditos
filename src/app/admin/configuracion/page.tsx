"use client";

import { RotateCcw } from "lucide-react";
import { useState } from "react";
import { MoneyField } from "@/components/money/money-field";
import { Notice, PageHeader, Section } from "@/components/shared/bits";
import { Field, Segmented, TextInput } from "@/components/shared/fields";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { DeviceActions } from "@/components/views/caja-views";
import { describeLateFeeRule } from "@/lib/business-rules";
import { normalizeArPhone } from "@/lib/codes";
import { handleResult } from "@/lib/feedback";
import { cn } from "@/lib/utils";
import { demoActions, useBrand } from "@/store/demo-store";
import { ui } from "@/store/ui-store";
import type { BrandSettings, LateFeeMode, LateFeePer } from "@/types/domain";

export default function OwnerSettingsPage() {
  const brand = useBrand();
  // Si la configuración cambia por fuera (resetear la demo, deshacer), el formulario arranca de nuevo con esos datos.
  return <SettingsForm key={JSON.stringify(brand)} brand={brand} />;
}

function SettingsForm({ brand }: { brand: BrandSettings }) {
  const [form, setForm] = useState<BrandSettings>(brand);
  const [percent, setPercent] = useState(String(brand.lateFee.percentBps / 100).replace(".", ","));
  const [error, setError] = useState<string | null>(null);
  const dirty = JSON.stringify(form) !== JSON.stringify(brand) || percent !== String(brand.lateFee.percentBps / 100).replace(".", ",");

  const text = (key: "brandName" | "slogan" | "location" | "transferAlias" | "transferHolder" | "whatsapp" | "demoWhatsappOverride" | "certificatePrefix") => ({
    value: form[key],
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => setForm((current) => ({ ...current, [key]: event.target.value })),
  });
  const setFee = (patch: Partial<BrandSettings["lateFee"]>) => setForm((current) => ({ ...current, lateFee: { ...current.lateFee, ...patch } }));

  const save = () => {
    const whatsapp = normalizeArPhone(form.whatsapp) ?? (/^549\d{10}$/.test(form.whatsapp) ? form.whatsapp : null);
    if (!whatsapp) return setError("Revisá tu WhatsApp: va con código de área, sin 0 y sin 15. Ej.: 2323 412345");
    const override = form.demoWhatsappOverride.trim() ? normalizeArPhone(form.demoWhatsappOverride) : "";
    if (override === null) return setError("Revisá el número de prueba: va con código de área, sin 0 y sin 15.");
    const percentBps = Math.round(Number(percent.replace(",", ".")) * 100);
    if (form.lateFee.mode === "percent" && (!Number.isFinite(percentBps) || percentBps <= 0 || percentBps > 10_000)) {
      return setError("El porcentaje de recargo tiene que ser un número entre 0,1 y 100.");
    }
    setError(null);
    const next: BrandSettings = {
      ...form,
      brandName: form.brandName.trim() || brand.brandName,
      transferAlias: form.transferAlias.trim().toUpperCase(),
      certificatePrefix: form.certificatePrefix.trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8) || brand.certificatePrefix,
      whatsapp,
      demoWhatsappOverride: override,
      lateFee: { ...form.lateFee, percentBps: form.lateFee.mode === "percent" ? percentBps : form.lateFee.percentBps },
    };
    const result = demoActions.updateBrandSettings(next);
    if (handleResult(result, "Configuración guardada")) setForm(result.brand);
  };

  return (
    <>
      <PageHeader title="Configuración" subtitle="Los datos de tu negocio y las reglas de cobro." backHref="/admin" />

      <Section title="Cómo te pagan">
        <div className="flex flex-col gap-4">
          <Field label="Alias para transferencias" hint="Es el que copia el cliente desde su celular.">
            {({ id, describedBy }) => <TextInput id={id} aria-describedby={describedBy} className="font-mono uppercase" autoCapitalize="characters" autoComplete="off" {...text("transferAlias")} />}
          </Field>
          <Field label="Titular de la cuenta">{({ id }) => <TextInput id={id} autoComplete="off" {...text("transferHolder")} />}</Field>
          <Field label="Tu WhatsApp" hint="Ahí te escriben los clientes cuando avisan que pagaron.">
            {({ id, describedBy }) => <TextInput id={id} aria-describedby={describedBy} inputMode="tel" autoComplete="off" {...text("whatsapp")} />}
          </Field>
        </div>
      </Section>

      <Section title="Recargo por atraso">
        <div className="flex items-center gap-3 rounded-xl border border-hairline bg-surface px-3.5 py-3">
          <label htmlFor="fee-enabled" className="min-w-0 flex-1">
            <span className="block text-[0.9375rem] font-semibold text-fg">Calcular recargo en cuotas vencidas</span>
            <span className="block text-[0.875rem] text-fg-muted">El cobrador siempre lo puede perdonar. Queda anotado en el recibo.</span>
          </label>
          <Switch id="fee-enabled" checked={form.lateFee.enabled} onCheckedChange={(enabled) => setFee({ enabled })} />
        </div>
        {form.lateFee.enabled ? (
          <div className="mt-4 flex flex-col gap-4">
            <div>
              <p className="mb-2 text-[0.9375rem] font-semibold text-fg">Cómo se calcula</p>
              <Segmented<LateFeeMode>
                ariaLabel="Cómo se calcula el recargo"
                value={form.lateFee.mode}
                onChange={(mode) => setFee({ mode })}
                options={[
                  { value: "percent", label: "Porcentaje" },
                  { value: "fixed", label: "Monto fijo" },
                ]}
              />
            </div>
            {form.lateFee.mode === "percent" ? (
              <Field label="Porcentaje de recargo (sobre lo que falta pagar)">
                {({ id }) => (
                  <div className="relative">
                    <TextInput id={id} inputMode="decimal" value={percent} onChange={(event) => setPercent(event.target.value.replace(/[^\d,]/g, "").slice(0, 5))} className="num pr-10" />
                    <span className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-fg-muted">%</span>
                  </div>
                )}
              </Field>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <Field label="En pesos">
                  {({ id }) => (
                    <MoneyField id={id} currency="ARS" valueCents={form.lateFee.fixedCents.ARS} onChangeCents={(cents) => setFee({ fixedCents: { ...form.lateFee.fixedCents, ARS: cents ?? 0 } })} />
                  )}
                </Field>
                <Field label="En dólares">
                  {({ id }) => (
                    <MoneyField id={id} currency="USD" valueCents={form.lateFee.fixedCents.USD} onChangeCents={(cents) => setFee({ fixedCents: { ...form.lateFee.fixedCents, USD: cents ?? 0 } })} />
                  )}
                </Field>
              </div>
            )}
            <div>
              <p className="mb-2 text-[0.9375rem] font-semibold text-fg">Cuántas veces se cobra</p>
              <Segmented<LateFeePer>
                ariaLabel="Cuántas veces se cobra el recargo"
                value={form.lateFee.per}
                onChange={(per) => setFee({ per })}
                options={[
                  { value: "once", label: "Una sola vez" },
                  { value: "week", label: "Por cada semana de atraso" },
                ]}
              />
            </div>
            <Notice tone="neutral">
              Así queda: <strong className="text-fg">{describeLateFeeRule({ ...form.lateFee, percentBps: Math.round(Number(percent.replace(",", ".")) * 100) || 0 }, "ARS")}</strong>.
              No cambia las cuotas: va en un renglón aparte del recibo.
            </Notice>
          </div>
        ) : null}
      </Section>

      <Section title="Tu marca">
        <div className="flex flex-col gap-4">
          <Field label="Nombre del negocio">{({ id }) => <TextInput id={id} autoComplete="off" {...text("brandName")} />}</Field>
          <Field label="Frase del negocio">{({ id }) => <TextInput id={id} autoComplete="off" {...text("slogan")} />}</Field>
          <Field label="Ciudad">{({ id }) => <TextInput id={id} autoComplete="off" {...text("location")} />}</Field>
          <Field label="Letras del código del Libre de Deuda" hint={`Los Libre de Deuda salen como ${(form.certificatePrefix || "NAPO").toUpperCase()}-8K4M-29PQ.`}>
            {({ id, describedBy }) => <TextInput id={id} aria-describedby={describedBy} className="font-mono uppercase" autoCapitalize="characters" autoComplete="off" maxLength={8} {...text("certificatePrefix")} />}
          </Field>
        </div>
      </Section>

      <Section title="Solo para la demo">
        <Field label="Número de prueba para WhatsApp" optional hint="Si lo completás, todos los mensajes de la app salen a este número y no a los clientes de ejemplo.">
          {({ id, describedBy }) => <TextInput id={id} aria-describedby={describedBy} inputMode="tel" autoComplete="off" placeholder="2323 412345" {...text("demoWhatsappOverride")} />}
        </Field>
        <Button variant="secondary" block className="mt-3" onClick={() => ui.show("demoMenu", true)}>
          <RotateCcw aria-hidden />
          Reiniciar demo o cambiar de vista
        </Button>
      </Section>

      <div className={cn("mt-6", dirty && "sticky bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-10")}>
        {error ? (
          <Notice tone="danger" className="mb-2 bg-danger-tint">
            {error}
          </Notice>
        ) : null}
        <Button size="lg" block disabled={!dirty} onClick={save} className="shadow-lift">
          {dirty ? "Guardar cambios" : "No hay cambios para guardar"}
        </Button>
      </div>

      <Section title="Tu cuenta y esta app">
        <DeviceActions />
      </Section>
    </>
  );
}
