"use client";

import type * as React from "react";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { cn } from "@/lib/utils";

/** Drawer de formulario: título, cuerpo con scroll y pie fijo con la acción principal. */
export function FormDrawer({
  open,
  onOpenChange,
  title,
  description,
  footer,
  children,
  className,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: React.ReactNode;
  description?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Drawer open={open} onOpenChange={onOpenChange} repositionInputs={false}>
      <DrawerContent
        className={cn(
          "mx-auto w-full max-w-xl bg-canvas data-[vaul-drawer-direction=bottom]:max-h-[94dvh]",
          className,
        )}
      >
        <div className="px-4 pt-2 pb-3">
          <DrawerTitle className="font-display text-xl font-semibold text-ink">{title}</DrawerTitle>
          {description ? (
            <DrawerDescription className="mt-0.5 text-[15px] text-fg-muted">{description}</DrawerDescription>
          ) : (
            <DrawerDescription className="sr-only">Formulario</DrawerDescription>
          )}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-5">{children}</div>
        {footer ? (
          <div className="border-t border-line bg-surface p-3 pb-[max(12px,env(safe-area-inset-bottom))]">{footer}</div>
        ) : null}
      </DrawerContent>
    </Drawer>
  );
}

/** Campo con etiqueta y ayuda. */
export function Field({
  label,
  htmlFor,
  hint,
  children,
  className,
}: {
  label: React.ReactNode;
  htmlFor?: string;
  hint?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("grid gap-2", className)}>
      <label htmlFor={htmlFor} className="text-[15px] font-semibold text-ink">
        {label}
      </label>
      {children}
      {hint ? <p className="text-sm text-fg-subtle">{hint}</p> : null}
    </div>
  );
}

/** Selector segmentado grande (moneda, frecuencia, etc.). */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  ariaLabel,
}: {
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: React.ReactNode }[];
  ariaLabel: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className="grid gap-1 rounded-xl border border-line bg-surface p-1"
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            "h-10 rounded-lg text-[15px] font-medium transition-colors",
            value === option.value ? "bg-ink text-on-ink" : "text-fg-muted hover:bg-field hover:text-ink",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
