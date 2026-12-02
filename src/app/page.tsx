"use client";

import { ArrowRight, Bike, ShieldCheck, UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { NapoLogo } from "@/components/shared/napo-logo";
import { demoActions, useBrand } from "@/store/demo-store";

const PORTALS = [
  {
    key: "owner" as const,
    icon: ShieldCheck,
    title: "Dueño",
    who: "Napo",
    text: "Torre de control, caja, stock, préstamos y comisiones.",
  },
  {
    key: "seller" as const,
    icon: Bike,
    title: "Vendedor",
    who: "Lucas Benítez",
    text: "Cobros en la calle, catálogo para compartir y su caja.",
  },
  {
    key: "customer" as const,
    icon: UserRound,
    title: "Cliente",
    who: "Raúl Fernández, jubilado",
    text: "Sus cuotas, el alias para transferir y sus recibos.",
  },
];

export default function EntryPage() {
  const router = useRouter();
  const brand = useBrand();

  return (
    <main className="mx-auto flex min-h-[calc(100dvh-44px)] w-full max-w-md flex-col px-5 pt-8 pb-10">
      <div className="flex flex-col items-center text-center">
        <NapoLogo
          variant="full"
          brandName={brand.brandName}
          tagline={brand.tagline}
          slogan={brand.slogan}
          className="size-56 animate-rise drop-shadow-[0_18px_30px_rgb(0_0_0/0.25)] sm:size-64"
        />
        <h1 className="mt-8 font-display text-2xl font-semibold text-ink">Probá el sistema en tu celular</h1>
        <p className="mt-2 max-w-xs text-[15px] leading-relaxed text-fg-muted">
          Elegí con qué perfil entrar. Podés cambiar en cualquier momento desde la barra negra de arriba.
        </p>
      </div>

      <nav className="mt-8 grid gap-3" aria-label="Portales">
        {PORTALS.map(({ key, icon: Icon, title, who, text }) => (
          <button
            key={key}
            type="button"
            onClick={() => router.push(demoActions.switchTo(key))}
            className="group flex items-center gap-4 rounded-2xl border border-transparent bg-surface p-4 text-left shadow-card transition-all hover:border-line active:scale-[0.99]"
          >
            <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-ink text-on-ink">
              <Icon className="size-6" strokeWidth={1.6} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-baseline gap-2">
                <span className="font-display text-[17px] font-semibold text-ink">{title}</span>
                <span className="truncate text-sm text-fg-subtle">{who}</span>
              </span>
              <span className="mt-0.5 block text-sm leading-snug text-fg-muted">{text}</span>
            </span>
            <ArrowRight className="size-5 shrink-0 text-fg-faint transition-transform group-hover:translate-x-0.5 group-hover:text-ink" />
          </button>
        ))}
      </nav>

      <Link
        href="/login"
        className="mx-auto mt-6 inline-flex h-11 items-center rounded-lg px-4 text-[15px] font-medium text-ink underline decoration-line underline-offset-4 hover:decoration-ink"
      >
        Ver la pantalla de ingreso
      </Link>

      <p className="mt-auto pt-10 text-center text-xs leading-relaxed text-fg-subtle">
        Demo interactiva · {brand.location}
        <br />
        Lo que cargues queda guardado solo en este dispositivo.
      </p>
    </main>
  );
}
