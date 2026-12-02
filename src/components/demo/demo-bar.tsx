"use client";

import { Ellipsis, FlaskConical, LogIn, QrCode, RotateCcw, X } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SEED_CERTIFICATE_CODE } from "@/data/mock-seed";
import { cn } from "@/lib/utils";
import { demoActions, useSession } from "@/store/demo-store";

const PERSONAS = [
  { key: "owner", short: "Dueño", long: "Dueño", role: "owner" },
  { key: "seller", short: "Lucas", long: "Vendedor: Lucas", role: "seller" },
  { key: "customer", short: "Raúl", long: "Cliente: Raúl", role: "customer" },
] as const;

/**
 * Barra de demo: cambia de perfil en 1 toque, sin loguearse.
 * Se puede ocultar a una pastilla para que no tape nada en la reunión.
 */
export function DemoBar() {
  const router = useRouter();
  const pathname = usePathname();
  const session = useSession();
  const [collapsed, setCollapsed] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  if (pathname?.startsWith("/verificar")) return null;

  if (collapsed) {
    return (
      <button
        type="button"
        onClick={() => setCollapsed(false)}
        className="fixed top-2 right-2 z-50 flex h-8 items-center gap-1.5 rounded-full bg-ink px-3 text-xs font-semibold tracking-wide text-on-ink shadow-lift print:hidden"
        aria-label="Mostrar barra de demo"
      >
        <FlaskConical className="size-3.5" />
        DEMO
      </button>
    );
  }

  return (
    <div className="relative z-50 bg-ink text-on-ink print:hidden" data-print-hide>
      <div className="mx-auto flex h-11 max-w-6xl items-center gap-2 px-2 sm:px-4">
        <span className="flex shrink-0 items-center gap-1.5 pl-1 text-[11px] font-semibold tracking-[0.14em] text-white/60">
          <FlaskConical className="size-3.5" />
          <span className="hidden min-[400px]:inline">DEMO</span>
        </span>
        <div className="flex min-w-0 flex-1 items-center gap-1 rounded-full bg-white/10 p-1" role="group" aria-label="Cambiar de perfil">
          {PERSONAS.map((persona) => {
            const active = session?.role === persona.role;
            return (
              <button
                key={persona.key}
                type="button"
                aria-pressed={active}
                onClick={() => router.push(demoActions.switchTo(persona.key))}
                className={cn(
                  "h-7 min-w-0 flex-1 truncate rounded-full px-2 text-[13px] font-medium transition-colors",
                  active ? "bg-white text-ink" : "text-white/80 hover:bg-white/10 hover:text-white",
                )}
              >
                <span className="sm:hidden">{persona.short}</span>
                <span className="hidden sm:inline">{persona.long}</span>
              </button>
            );
          })}
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger
            className="flex size-9 shrink-0 items-center justify-center rounded-full text-white/80 hover:bg-white/10 hover:text-white"
            aria-label="Más opciones de la demo"
          >
            <Ellipsis className="size-5" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuItem className="h-11 gap-3 text-[15px]" onSelect={() => router.push("/login")}>
              <LogIn className="size-4" /> Ver login
            </DropdownMenuItem>
            <DropdownMenuItem
              className="h-11 gap-3 text-[15px]"
              onSelect={() => router.push(`/verificar/${SEED_CERTIFICATE_CODE}`)}
            >
              <QrCode className="size-4" /> Verificar QR
            </DropdownMenuItem>
            <DropdownMenuItem className="h-11 gap-3 text-[15px]" onSelect={() => setConfirmReset(true)}>
              <RotateCcw className="size-4" /> Resetear demo
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="h-11 gap-3 text-[15px]" onSelect={() => setCollapsed(true)}>
              <X className="size-4" /> Ocultar esta barra
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <ConfirmDialog
        open={confirmReset}
        onOpenChange={setConfirmReset}
        title="¿Volver a los datos de ejemplo?"
        description="Se borra todo lo que cargaste en la demo (ventas, cobros, rendiciones) y vuelven los escenarios preparados para la reunión."
        confirmLabel="Resetear demo"
        tone="destructive"
        onConfirm={() => {
          demoActions.resetDemo();
          toast.success("Demo reseteada", { description: "Volvieron los datos de ejemplo con la fecha de hoy." });
        }}
      />
    </div>
  );
}
