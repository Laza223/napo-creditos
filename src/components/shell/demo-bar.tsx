"use client";

import { Download, Ellipsis, LogIn, QrCode, RotateCcw, Share, SquarePlus } from "lucide-react";
import { useRouter } from "next/navigation";
import type * as React from "react";
import { toast } from "sonner";
import { SEED_IDS } from "@/data/mock-seed";
import { Notice, Panel, Row } from "@/components/shared/bits";
import { BottomSheet } from "@/components/shared/sheet";
import { Button } from "@/components/ui/button";
import { isIos, isStandalone } from "@/lib/browser";
import { cn } from "@/lib/utils";
import { demoActions, useSession } from "@/store/demo-store";
import { ui, useUi } from "@/store/ui-store";

type Persona = "owner" | "seller" | "customer";

const PERSONAS: { id: Persona; role: string; name: string; userId: string }[] = [
  { id: "owner", role: "Dueño", name: "Napo", userId: SEED_IDS.owner },
  { id: "seller", role: "Vendedor", name: "Lucas", userId: SEED_IDS.lucas },
  { id: "customer", role: "Cliente", name: "Raúl", userId: SEED_IDS.raul },
];

/**
 * Tira de la demo: cambia de perfil en 1 toque. Va arriba (la zona menos cómoda del celular)
 * porque es un control de la reunión, no de la app: en producción no existe.
 */
export function DemoBar() {
  const router = useRouter();
  const session = useSession();

  return (
    <div
      data-print-hide
      className="fixed inset-x-0 top-0 z-40 border-b border-hairline bg-surface pt-safe text-fg"
    >
      <div className="mx-auto flex h-12 max-w-lg items-stretch gap-1 px-2 py-1">
        <span className="grid place-items-center px-1.5 font-mono text-[0.6875rem] font-semibold tracking-[0.08em] text-fg-subtle">
          DEMO
        </span>
        <div className="grid min-w-0 flex-1 grid-cols-3 gap-1" role="group" aria-label="Ver la demo como">
          {PERSONAS.map((persona) => {
            const active = session?.userId === persona.userId;
            return (
              <button
                key={persona.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  ui.hideAll();
                  router.push(demoActions.switchTo(persona.id));
                }}
                className={cn(
                  "flex min-w-0 flex-col items-center justify-center rounded-lg leading-none transition-colors",
                  active ? "bg-ink text-on-ink" : "text-fg-muted hover:bg-field hover:text-fg",
                )}
              >
                <span className="text-[0.625rem] font-medium opacity-80">{persona.role}</span>
                <span className="mt-0.5 text-[0.875rem] font-semibold">{persona.name}</span>
              </button>
            );
          })}
        </div>
        <button
          type="button"
          aria-label="Más opciones de la demo"
          onClick={() => ui.show("demoMenu", true)}
          className="grid w-11 shrink-0 place-items-center rounded-lg text-fg-muted hover:bg-field hover:text-fg"
        >
          <Ellipsis className="size-6" aria-hidden />
        </button>
      </div>
    </div>
  );
}

export function DemoMenuSheet() {
  const router = useRouter();
  const open = useUi((s) => s.demoMenu);
  const go = (href: string) => {
    ui.hideAll();
    router.push(href);
  };

  return (
    <BottomSheet
      open={open}
      onOpenChange={(next) => !next && ui.hide("demoMenu")}
      title="Opciones de la demo"
      description="Esto es solo para mostrar la app. En la versión real no aparece."
    >
      <Panel>
        <Row
          leading={<LogIn className="size-6 text-fg-muted" aria-hidden />}
          title="Pantalla de ingreso"
          subtitle="Cómo entra cada persona con su usuario"
          onClick={() => {
            demoActions.logout();
            go("/login");
          }}
        />
        <Row
          leading={<QrCode className="size-6 text-fg-muted" aria-hidden />}
          title={<span className="whitespace-normal">Comprobar un Libre de Deuda</span>}
          subtitle="Lo que ve quien escanea el QR de un Libre de Deuda"
          onClick={() => go("/verificar")}
        />
        <Row
          leading={<Download className="size-6 text-fg-muted" aria-hidden />}
          title="Instalar en el celular"
          subtitle="Queda como una app, con su ícono"
          onClick={() => {
            ui.hide("demoMenu");
            ui.show("install", true);
          }}
        />
      </Panel>
      <Button
        variant="secondary"
        size="lg"
        block
        className="mt-4"
        onClick={() => {
          demoActions.resetDemo();
          const token = demoActions.undoToken();
          ui.hideAll();
          toast.success("Demo reiniciada", {
            description: "Volvieron los datos de ejemplo del principio.",
            duration: 8000,
            action: {
              label: "Deshacer",
              onClick: () => {
                if (demoActions.undo(token)) toast("Listo, volvió lo que tenías.");
                else toast.error("Ya no se puede deshacer: hubo otro cambio después.");
              },
            },
          });
        }}
      >
        <RotateCcw aria-hidden />
        Reiniciar demo
      </Button>
      <p className="mt-2 text-center text-[0.875rem] text-fg-muted">
        Borra lo que cargaste y vuelve a los datos de ejemplo.
      </p>
    </BottomSheet>
  );
}

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
}

let deferredPrompt: InstallPromptEvent | null = null;
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event as InstallPromptEvent;
  });
}

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex gap-3 py-3">
      <span className="num grid size-7 shrink-0 place-items-center rounded-full bg-ink text-[0.875rem] font-semibold text-on-ink">
        {n}
      </span>
      <span className="min-w-0 pt-0.5 text-base leading-snug text-fg">{children}</span>
    </li>
  );
}

/** Guía para dejar la app en la pantalla de inicio, en Android y en iPhone. */
export function InstallSheet() {
  const open = useUi((s) => s.install);
  // La hoja solo se abre en el navegador, así que se puede mirar el dispositivo en el momento.
  const platform: "ios" | "android" | "installed" = !open ? "android" : isStandalone() ? "installed" : isIos() ? "ios" : "android";

  return (
    <BottomSheet
      open={open}
      onOpenChange={(next) => !next && ui.hide("install")}
      title="Instalar en el celular"
      description="Se abre a pantalla completa y queda con su ícono, como cualquier app."
    >
      {platform === "installed" ? (
        <Notice tone="success" title="Ya está instalada">
          La estás usando desde el ícono de tu pantalla de inicio.
        </Notice>
      ) : platform === "ios" ? (
        <ol className="divide-y divide-hairline">
          <Step n={1}>
            Abrí esta página en <strong>Safari</strong> (en iPhone no se puede instalar desde otra app).
          </Step>
          <Step n={2}>
            Tocá <strong>Compartir</strong> <Share className="inline size-5 align-text-bottom" aria-hidden />, abajo
            en el medio.
          </Step>
          <Step n={3}>
            Bajá y elegí <strong>Agregar a inicio</strong>{" "}
            <SquarePlus className="inline size-5 align-text-bottom" aria-hidden />.
          </Step>
          <Step n={4}>
            Tocá <strong>Agregar</strong>. El ícono aparece en tu pantalla de inicio.
          </Step>
        </ol>
      ) : (
        <>
          <Button
            size="lg"
            block
            onClick={() => {
              if (deferredPrompt) {
                // Se cierra la hoja antes de abrir el cartel del sistema: si la persona lo ignora, la app no queda trabada.
                const prompt = deferredPrompt;
                deferredPrompt = null;
                ui.hide("install");
                void prompt.prompt().catch(() => {});
              } else {
                toast("Seguí los pasos de abajo para instalarla desde el menú de Chrome.");
              }
            }}
          >
            <Download aria-hidden />
            Instalar ahora
          </Button>
          <p className="mt-5 text-[0.9375rem] font-semibold text-fg">Si el botón no hace nada:</p>
          <ol className="divide-y divide-hairline">
            <Step n={1}>
              En <strong>Chrome</strong>, tocá los tres puntos de arriba a la derecha.
            </Step>
            <Step n={2}>
              Elegí <strong>Instalar app</strong> o <strong>Agregar a la pantalla principal</strong>.
            </Step>
            <Step n={3}>
              Confirmá con <strong>Instalar</strong>.
            </Step>
          </ol>
        </>
      )}
    </BottomSheet>
  );
}
