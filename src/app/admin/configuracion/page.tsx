"use client";

import { Save } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Field, Segmented } from "@/components/shared/form-drawer";
import { MoneyInput } from "@/components/shared/money-input";
import { NapoLogo } from "@/components/shared/napo-logo";
import { PageHeader } from "@/components/shared/portal-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { normalizeArPhone } from "@/lib/codes";
import { handleResult } from "@/lib/feedback";
import { demoActions, useBrand } from "@/store/demo-store";
import type { BrandSettings, LateFeeMode } from "@/types/domain";

export default function SettingsPage() {
  const brand = useBrand();
  const [form, setForm] = useState<BrandSettings>(brand);
  const set = (patch: Partial<BrandSettings>) => setForm((f) => ({ ...f, ...patch }));
  const setFee = (patch: Partial<BrandSettings["lateFee"]>) => setForm((f) => ({ ...f, lateFee: { ...f.lateFee, ...patch } }));

  function save() {
    const whatsapp = normalizeArPhone(form.whatsapp) ?? form.whatsapp.replace(/\D/g, "");
    let override = "";
    if (form.demoWhatsappOverride.trim()) {
      const normalized = normalizeArPhone(form.demoWhatsappOverride);
      if (!normalized) {
        toast.error("Revisá el número de prueba: va con código de área, sin 0 y sin 15.");
        return;
      }
      override = normalized;
    }
    const next = { ...form, whatsapp, demoWhatsappOverride: override };
    if (handleResult(demoActions.updateBrandSettings(next), "Configuración guardada")) setForm(next);
  }

  return (
    <div className="mx-auto grid w-full max-w-3xl gap-6">
      <PageHeader title="Configuración" description="Datos de la marca, cobros y recargo por atraso." />

      <section className="grid gap-4 rounded-2xl bg-surface p-5 shadow-card">
        <div className="flex items-center gap-4">
          <NapoLogo variant="full" brandName={form.brandName} tagline={form.tagline} slogan={form.slogan} className="size-24 shrink-0" />
          <div>
            <h2 className="font-display text-[17px] font-semibold text-ink">Marca</h2>
            <p className="text-sm text-fg-muted">Se usa en la app, los recibos, los certificados y los WhatsApp.</p>
          </div>
        </div>
        <Field label="Nombre" htmlFor="cfg-name">
          <Input id="cfg-name" value={form.brandName} onChange={(e) => set({ brandName: e.target.value })} />
        </Field>
        <Field label="Bajada" htmlFor="cfg-tagline">
          <Input id="cfg-tagline" value={form.tagline} onChange={(e) => set({ tagline: e.target.value })} />
        </Field>
        <Field label="Slogan" htmlFor="cfg-slogan">
          <Input id="cfg-slogan" value={form.slogan} onChange={(e) => set({ slogan: e.target.value })} />
        </Field>
        <Field label="Ubicación" htmlFor="cfg-location">
          <Input id="cfg-location" value={form.location} onChange={(e) => set({ location: e.target.value })} />
        </Field>
      </section>

      <section className="grid gap-4 rounded-2xl bg-surface p-5 shadow-card">
        <div>
          <h2 className="font-display text-[17px] font-semibold text-ink">Cobros</h2>
          <p className="text-sm text-fg-muted">Lo que ven los clientes para pagarte sin intermediarios.</p>
        </div>
        <Field label="Alias para transferencias" htmlFor="cfg-alias" hint="Aparece con un botón grande de “Copiar” en el portal del cliente.">
          <Input id="cfg-alias" value={form.transferAlias} onChange={(e) => set({ transferAlias: e.target.value.toUpperCase() })} className="num tracking-wide" />
        </Field>
        <Field label="Titular de la cuenta" htmlFor="cfg-holder">
          <Input id="cfg-holder" value={form.transferHolder} onChange={(e) => set({ transferHolder: e.target.value })} />
        </Field>
        <Field label="WhatsApp del negocio" htmlFor="cfg-wa" hint="Adonde te escriben los clientes para avisar que pagaron.">
          <Input id="cfg-wa" inputMode="tel" value={form.whatsapp} onChange={(e) => set({ whatsapp: e.target.value })} className="num" />
        </Field>
      </section>

      <section className="grid gap-4 rounded-2xl bg-surface p-5 shadow-card">
        <label className="flex items-start justify-between gap-4">
          <span>
            <span className="block font-display text-[17px] font-semibold text-ink">Recargo sugerido por atraso</span>
            <span className="mt-0.5 block text-sm text-fg-muted">
              Se calcula por semana (o fracción) de atraso sobre lo que falta de la cuota. Al cobrar siempre se puede cambiar o perdonar.
            </span>
          </span>
          <Switch checked={form.lateFee.enabled} onCheckedChange={(enabled) => setFee({ enabled })} className="mt-1 scale-125" />
        </label>
        {form.lateFee.enabled ? (
          <div className="grid gap-4">
            <Segmented<LateFeeMode>
              ariaLabel="Tipo de recargo"
              value={form.lateFee.mode}
              onChange={(mode) => setFee({ mode })}
              options={[
                { value: "percent", label: "Porcentaje" },
                { value: "fixed", label: "Monto fijo" },
              ]}
            />
            {form.lateFee.mode === "percent" ? (
              <Field label="Porcentaje por semana" htmlFor="cfg-pct">
                <div className="flex h-12 items-center rounded-lg border border-line bg-surface px-3.5">
                  <input
                    id="cfg-pct"
                    inputMode="decimal"
                    value={String(form.lateFee.percentBps / 100).replace(".", ",")}
                    onChange={(e) => {
                      const value = Number(e.target.value.replace(",", ".").replace(/[^\d.]/g, ""));
                      if (!Number.isNaN(value)) setFee({ percentBps: Math.round(Math.min(100, value) * 100) });
                    }}
                    className="num w-full bg-transparent text-lg font-semibold text-ink outline-none"
                  />
                  <span className="text-fg-subtle">%</span>
                </div>
              </Field>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <Field label="Por semana en pesos">
                  <MoneyInput currency="ARS" valueCents={form.lateFee.fixedCents.ARS} onChangeCents={(v) => setFee({ fixedCents: { ...form.lateFee.fixedCents, ARS: v ?? 0 } })} />
                </Field>
                <Field label="Por semana en dólares">
                  <MoneyInput currency="USD" valueCents={form.lateFee.fixedCents.USD} onChangeCents={(v) => setFee({ fixedCents: { ...form.lateFee.fixedCents, USD: v ?? 0 } })} />
                </Field>
              </div>
            )}
          </div>
        ) : null}
      </section>

      <section className="grid gap-4 rounded-2xl border border-dashed border-line bg-surface p-5">
        <div>
          <h2 className="font-display text-[17px] font-semibold text-ink">Número de prueba (solo demo)</h2>
          <p className="text-sm text-fg-muted">
            Los clientes de la demo tienen teléfonos inventados. Si ponés tu celular acá, todos los WhatsApp (recibos, recordatorios,
            accesos) te llegan a vos.
          </p>
        </div>
        <Input
          inputMode="tel"
          placeholder="Ej.: 2323 412345"
          value={form.demoWhatsappOverride}
          onChange={(e) => set({ demoWhatsappOverride: e.target.value })}
          className="num"
          aria-label="Número de prueba para WhatsApp"
        />
      </section>

      <div className="sticky bottom-[calc(80px+env(safe-area-inset-bottom))] z-10 lg:bottom-4">
        <Button size="xl" className="w-full shadow-lift" onClick={save}>
          <Save /> Guardar configuración
        </Button>
      </div>
    </div>
  );
}
