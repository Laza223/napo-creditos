"use client";

import { X } from "lucide-react";
import type * as React from "react";
import { Drawer } from "vaul";
import type { ThemeName } from "@/lib/theme";
import { cn } from "@/lib/utils";

/**
 * Hoja inferior: el lugar de todas las acciones (cobrar, rendir, vender, ver un documento).
 * Sube desde abajo, deja la acción principal en el pie, al alcance del pulgar, y siempre
 * tiene un botón "Cerrar" visible: no hace falta saber que se puede deslizar.
 */
export function BottomSheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  tall = false,
  theme,
  className,
  bodyClassName,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: React.ReactNode;
  description?: React.ReactNode;
  children: React.ReactNode;
  /** Pie fijo: acá va el botón principal de la hoja. */
  footer?: React.ReactNode;
  /** Ocupa casi toda la pantalla (formularios largos, documentos). */
  tall?: boolean;
  /** Fuerza un tema dentro de la hoja (los documentos van siempre en papel). */
  theme?: ThemeName;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange} repositionInputs={false}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-50 bg-scrim" />
        <Drawer.Content
          data-theme={theme}
          aria-describedby={undefined}
          className={cn(
            "fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[94dvh] w-full max-w-lg flex-col rounded-t-3xl border border-b-0 border-hairline bg-elevated text-fg shadow-sheet outline-none",
            tall && "h-[94dvh]",
            className,
          )}
        >
          <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-line" aria-hidden />
          <div className="flex shrink-0 items-start gap-3 px-5 pt-3 pb-3">
            <div className="min-w-0 flex-1 pt-1.5">
              <Drawer.Title className="text-xl leading-tight font-semibold text-fg">{title}</Drawer.Title>
              {description ? (
                <Drawer.Description className="mt-1 text-[0.9375rem] leading-snug text-fg-muted">
                  {description}
                </Drawer.Description>
              ) : null}
            </div>
            <Drawer.Close
              aria-label="Cerrar"
              className="-mr-2 grid size-12 shrink-0 place-items-center rounded-xl text-fg-muted hover:bg-field hover:text-fg"
            >
              <X className="size-6" aria-hidden />
            </Drawer.Close>
          </div>
          <div className={cn("min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5", bodyClassName)}>
            {children}
          </div>
          {footer ? (
            <div className="shrink-0 border-t border-hairline bg-elevated px-5 pt-3 pb-[max(env(safe-area-inset-bottom),0.875rem)]">
              {footer}
            </div>
          ) : null}
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
