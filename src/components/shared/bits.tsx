"use client";

import { Car, Check, Copy, MessageCircle, Package, Search, Smartphone, Tv, X } from "lucide-react";
import { useState } from "react";
import type * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { openWhatsapp } from "@/lib/whatsapp";
import type { ProductCategory } from "@/types/domain";

export const CATEGORY_LABEL: Record<ProductCategory, string> = {
  vehiculo: "Vehículos",
  celular: "Celulares",
  electrodomestico: "Electrodomésticos",
  otro: "Otros",
};

export const CATEGORY_SINGULAR: Record<ProductCategory, string> = {
  vehiculo: "Vehículo",
  celular: "Celular",
  electrodomestico: "Electrodoméstico",
  otro: "Otro",
};

const CATEGORY_ICON: Record<ProductCategory, React.ComponentType<{ className?: string; strokeWidth?: number }>> = {
  vehiculo: Car,
  celular: Smartphone,
  electrodomestico: Tv,
  otro: Package,
};

/** Foto del producto o, si no hay, una placa limpia con el ícono del rubro. */
export function ProductThumb({
  category,
  imageDataUrl,
  name,
  className,
}: {
  category: ProductCategory;
  imageDataUrl: string | null;
  name: string;
  className?: string;
}) {
  const Icon = CATEGORY_ICON[category];
  if (imageDataUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={imageDataUrl} alt={name} className={cn("aspect-square rounded-xl object-cover", className)} />
    );
  }
  return (
    <div
      role="img"
      aria-label={name}
      className={cn(
        "flex aspect-square items-center justify-center rounded-xl bg-gradient-to-b from-field to-hairline text-fg-muted",
        className,
      )}
    >
      <Icon className="size-[42%]" strokeWidth={1.15} />
    </div>
  );
}

export function SearchInput({
  value,
  onChange,
  placeholder = "Buscar por nombre o DNI",
  className,
  large = false,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  large?: boolean;
}) {
  return (
    <label className={cn("relative block", className)}>
      <span className="sr-only">{placeholder}</span>
      <Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-fg-subtle" />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className={cn(
          "w-full rounded-xl border border-line bg-surface pr-11 pl-11 text-base text-ink outline-none placeholder:text-fg-subtle focus-visible:border-focus focus-visible:ring-3 focus-visible:ring-ring/30 [&::-webkit-search-cancel-button]:hidden",
          large ? "h-14 text-lg" : "h-12",
        )}
      />
      {value ? (
        <button
          type="button"
          onClick={() => onChange("")}
          className="absolute top-1/2 right-2 flex size-9 -translate-y-1/2 items-center justify-center rounded-full text-fg-subtle hover:bg-field"
          aria-label="Borrar búsqueda"
        >
          <X className="size-4" />
        </button>
      ) : null}
    </label>
  );
}

export function EmptyState({
  icon: Icon = Check,
  title,
  description,
  action,
}: {
  icon?: React.ComponentType<{ className?: string }>;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-line px-6 py-10 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-field text-fg-muted">
        <Icon className="size-6" />
      </span>
      <div className="grid gap-1">
        <p className="font-display text-base font-semibold text-ink">{title}</p>
        {description ? <p className="text-sm text-fg-muted">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function WhatsAppButton({
  url,
  children = "WhatsApp",
  size = "default",
  variant = "outline",
  className,
  iconOnly = false,
}: {
  url: string;
  children?: React.ReactNode;
  size?: React.ComponentProps<typeof Button>["size"];
  variant?: React.ComponentProps<typeof Button>["variant"];
  className?: string;
  iconOnly?: boolean;
}) {
  return (
    <Button
      type="button"
      variant={variant}
      size={iconOnly ? "icon" : size}
      className={className}
      onClick={() => openWhatsapp(url)}
      aria-label={iconOnly ? "Mandar WhatsApp" : undefined}
    >
      <MessageCircle />
      {iconOnly ? null : children}
    </Button>
  );
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Safari viejo o contexto sin permisos: copia con un textarea temporal.
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  }
}

export function CopyButton({
  text,
  label,
  copiedMessage,
  copiedDescription,
  size = "default",
  variant = "outline",
  className,
}: {
  text: string;
  label: React.ReactNode;
  copiedMessage: string;
  copiedDescription?: string;
  size?: React.ComponentProps<typeof Button>["size"];
  variant?: React.ComponentProps<typeof Button>["variant"];
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      className={className}
      onClick={async () => {
        const ok = await copyText(text);
        if (ok) {
          setCopied(true);
          toast.success(copiedMessage, copiedDescription ? { description: copiedDescription } : undefined);
          window.setTimeout(() => setCopied(false), 2500);
        } else {
          toast.error("No pudimos copiar. Mantené apretado el texto para copiarlo a mano.");
        }
      }}
    >
      {copied ? <Check /> : <Copy />}
      {label}
    </Button>
  );
}

/** Barra de progreso de cuotas. */
export function ProgressBar({
  value,
  tone = "ink",
  className,
  label,
}: {
  value: number;
  tone?: "ink" | "success" | "warning" | "danger";
  className?: string;
  label?: string;
}) {
  const color = {
    ink: "bg-ink",
    success: "bg-success",
    warning: "bg-warning",
    danger: "bg-danger",
  }[tone];
  const pct = Math.max(0, Math.min(1, value)) * 100;
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      aria-label={label}
      className={cn("h-2 w-full overflow-hidden rounded-full bg-field", className)}
    >
      <div className={cn("h-full rounded-full transition-[width] duration-500", color)} style={{ width: `${pct}%` }} />
    </div>
  );
}

/** Título de sección con acción opcional a la derecha. */
export function SectionTitle({
  children,
  action,
  className,
  id,
}: {
  children: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <div className={cn("flex items-center justify-between gap-3", className)}>
      <h2 id={id} className="font-display text-[17px] font-semibold text-ink">
        {children}
      </h2>
      {action}
    </div>
  );
}
