"use client";

import { LogIn, QrCode } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { NapoLogo } from "@/components/brand/napo-logo";
import { Initials, Panel, Row } from "@/components/shared/bits";
import { Button } from "@/components/ui/button";
import { demoActions, useBrand } from "@/store/demo-store";

const PERSONAS = [
  { id: "owner", name: "Napo", title: "Soy Napo, el dueño", subtitle: "Plata en la calle, stock, cobradores y comisiones" },
  { id: "seller", name: "Lucas", title: "Soy Lucas, vendedor", subtitle: "Cobrar en la calle y rendir la caja" },
  { id: "customer", name: "Raúl", title: "Soy Raúl, cliente", subtitle: "Ver mi cuota, pagarla y tener mis recibos" },
] as const;

/** Entrada de la demo: el sello de la marca y las tres formas de ver la app. */
export default function EntryPage() {
  const router = useRouter();
  const brand = useBrand();
  return (
    <main className="mx-auto flex min-h-[calc(100dvh-3rem-env(safe-area-inset-top))] w-full max-w-lg flex-col px-4 pt-6 pb-8">
      <div className="flex flex-col items-center">
        <NapoLogo
          variant="seal"
          brandName={brand.brandName}
          tagline={brand.tagline}
          slogan={brand.slogan}
          className="size-56 animate-rise"
        />
        <h1 className="mt-6 text-center text-2xl leading-tight font-semibold text-fg">¿Cómo querés ver la app?</h1>
        <p className="mt-1.5 max-w-xs text-center text-[0.9375rem] leading-snug text-fg-muted">
          Es la misma app para los tres. Cada uno ve lo suyo.
        </p>
      </div>

      <Panel className="mt-6">
        {PERSONAS.map((persona) => (
          <Row
            key={persona.id}
            leading={<Initials name={persona.name} />}
            title={persona.title}
            subtitle={persona.subtitle}
            onClick={() => router.push(demoActions.switchTo(persona.id))}
          />
        ))}
      </Panel>

      <div className="mt-auto flex flex-col gap-2 pt-8">
        <Button asChild variant="secondary" size="lg" block>
          <Link href="/login">
            <LogIn aria-hidden />
            Entrar con usuario y clave
          </Link>
        </Button>
        <Button asChild variant="ghost" block>
          <Link href="/verificar">
            <QrCode aria-hidden />
            Verificar un Libre de Deuda
          </Link>
        </Button>
      </div>
    </main>
  );
}
