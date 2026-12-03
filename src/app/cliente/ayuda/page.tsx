"use client";

import { MessageCircle } from "lucide-react";
import { PageHeader, Section } from "@/components/shared/bits";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { DeviceActions } from "@/components/views/caja-views";
import { formatPhone } from "@/lib/codes";
import { helpMessage, openWhatsapp, whatsappUrl } from "@/lib/whatsapp";
import { useBrand, useCurrentCustomer, useOwnerName } from "@/store/demo-store";
import { usePrefs } from "@/store/prefs-store";
import { fullName } from "@/store/selectors";

const QUESTIONS = [
  {
    q: "¿Cómo pago mi cuota?",
    a: "En Inicio tocá “Copiar alias”, abrí tu banco o billetera, elegí transferir y pegá el alias. Después tocá “Avisar que pagué”. También podés pagarle en efectivo a tu cobrador.",
  },
  {
    q: "¿Dónde veo lo que ya pagué?",
    a: "Abajo, en Recibos. Cada pago tiene su recibo: lo podés abrir, imprimir o mandar por WhatsApp.",
  },
  {
    q: "¿Qué es el Libre de Deuda?",
    a: "Es el certificado que te damos cuando terminás de pagar. Dice que ya no debés nada por esa compra o préstamo y tiene un código QR para comprobar que es real.",
  },
  {
    q: "No puedo pagar esta semana, ¿qué hago?",
    a: "Escribinos antes del vencimiento. Siempre es mejor avisar: lo charlamos y vemos cómo seguir.",
  },
];

export default function CustomerHelpPage() {
  const brand = useBrand();
  const ownerName = useOwnerName();
  const customer = useCurrentCustomer();
  const textScale = usePrefs((s) => s.textScale);
  const toggleTextScale = usePrefs((s) => s.toggleTextScale);
  if (!customer) return null;

  return (
    <>
      <PageHeader title="Ayuda" subtitle={`Si algo no te queda claro, escribile a ${ownerName}. Te contesta una persona.`} />

      <Button variant="whatsapp"
        size="lg"
        block
        className="h-auto min-h-16 py-3 text-lg whitespace-normal"
        onClick={() => openWhatsapp(whatsappUrl(brand.whatsapp, helpMessage({ brand, customerFullName: fullName(customer) }), brand))}
      >
        <MessageCircle aria-hidden />
        Escribirle a {ownerName}
      </Button>
      <p className="mt-2 text-center text-[0.9375rem] text-fg-muted">
        Te abre WhatsApp. También podés llamar al{" "}
        <a href={`tel:+${brand.whatsapp}`} className="num inline-flex min-h-12 items-center font-semibold text-fg underline">
          {formatPhone(brand.whatsapp)}
        </a>
      </p>

      <Section title="Preguntas comunes">
        <div className="divide-y divide-hairline rounded-2xl border border-hairline bg-surface px-4 shadow-card">
          {QUESTIONS.map((item) => (
            <div key={item.q} className="py-4">
              <h3 className="text-base font-semibold text-fg">{item.q}</h3>
              <p className="mt-1 text-base leading-relaxed text-fg-muted">{item.a}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Tamaño de letra y cuenta">
        <div className="mb-3 flex items-center gap-3 rounded-xl border border-hairline bg-surface px-3.5 py-3">
          <label htmlFor="text-scale" className="min-w-0 flex-1">
            <span className="block text-base font-semibold text-fg">Letra más grande</span>
            <span className="block text-[0.9375rem] text-fg-muted">Agranda todo el texto de la app.</span>
          </label>
          <Switch id="text-scale" checked={textScale === "grande"} onCheckedChange={toggleTextScale} />
        </div>
        <DeviceActions />
      </Section>
    </>
  );
}
