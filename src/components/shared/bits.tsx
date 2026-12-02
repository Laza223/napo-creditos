"use client";

import { ArrowLeft, Check, ChevronRight, Clock, Copy, TriangleAlert } from "lucide-react";
import Link from "next/link";
import type * as React from "react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { copyText } from "@/lib/browser";
import type { Tone } from "@/lib/labels";
import { cn } from "@/lib/utils";

const TONE_PILL: Record<Tone, string> = {
  success: "bg-success-tint text-success-text",
  warning: "bg-warning-tint text-warning-text",
  danger: "bg-danger-tint text-danger-text",
  neutral: "bg-field text-fg-muted",
};

const TONE_ICON: Record<Tone, React.ComponentType<{ className?: string }> | null> = {
  success: Check,
  warning: Clock,
  danger: TriangleAlert,
  neutral: null,
};

/** Estado de la plata: color + ícono + palabra, siempre los tres. */
export function StatusPill({
  tone,
  children,
  icon,
  className,
}: {
  tone: Tone;
  children: React.ReactNode;
  icon?: React.ComponentType<{ className?: string }> | null;
  className?: string;
}) {
  const Icon = icon === undefined ? TONE_ICON[tone] : icon;
  return (
    <span
      className={cn(
        "inline-flex h-7 max-w-full items-center gap-1.5 rounded-full px-2.5 text-[0.8125rem] font-semibold whitespace-nowrap",
        TONE_PILL[tone],
        className,
      )}
    >
      {Icon ? <Icon className="size-3.5 shrink-0" aria-hidden /> : null}
      <span className="truncate">{children}</span>
    </span>
  );
}

/** Aviso dentro de una pantalla. Borde completo y fondo suave: nunca una raya de costado. */
export function Notice({
  tone = "neutral",
  icon: Icon,
  title,
  children,
  className,
}: {
  tone?: Tone;
  icon?: React.ComponentType<{ className?: string }>;
  title?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}) {
  const tones: Record<Tone, string> = {
    success: "border-success/40 bg-success-tint text-success-text",
    warning: "border-warning/40 bg-warning-tint text-warning-text",
    danger: "border-danger/40 bg-danger-tint text-danger-text",
    neutral: "border-hairline bg-surface text-fg-muted",
  };
  const DefaultIcon = Icon ?? TONE_ICON[tone];
  return (
    <div className={cn("flex gap-3 rounded-xl border p-3.5 text-[0.9375rem] leading-snug", tones[tone], className)}>
      {DefaultIcon ? <DefaultIcon className="mt-0.5 size-5 shrink-0" aria-hidden /> : null}
      <div className="min-w-0">
        {title ? <p className="font-semibold">{title}</p> : null}
        {children ? <div className={cn(title && "mt-0.5", tone !== "neutral" && "opacity-95")}>{children}</div> : null}
      </div>
    </div>
  );
}

/** Bloque de una pantalla: título, acción opcional a la derecha y contenido. */
export function Section({
  title,
  action,
  children,
  className,
}: {
  title?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("mt-8 first:mt-0", className)}>
      {title ? (
        <div className="mb-3 flex min-h-8 items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-fg">{title}</h2>
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}

/** Lista agrupada: filas separadas por una línea fina dentro de un mismo contorno. */
export function Panel({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("divide-y divide-hairline overflow-hidden rounded-2xl border border-hairline bg-surface", className)}>
      {children}
    </div>
  );
}

/** Fila de una lista. Si lleva a algún lado (href u onClick), toda la fila se toca y muestra la flecha. */
export function Row({
  leading,
  title,
  subtitle,
  right,
  href,
  onClick,
  className,
  ariaLabel,
}: {
  leading?: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  right?: React.ReactNode;
  href?: string;
  onClick?: () => void;
  className?: string;
  ariaLabel?: string;
}) {
  const interactive = Boolean(href || onClick);
  const content = (
    <>
      {leading ? <span className="shrink-0">{leading}</span> : null}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-base font-semibold text-fg">{title}</span>
        {subtitle ? <span className="mt-0.5 block text-[0.875rem] leading-snug text-fg-muted">{subtitle}</span> : null}
      </span>
      {right ? <span className="shrink-0 text-right">{right}</span> : null}
      {interactive ? <ChevronRight className="size-5 shrink-0 text-fg-faint" aria-hidden /> : null}
    </>
  );
  const classes = cn(
    "flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left",
    interactive && "transition-colors hover:bg-field active:bg-field",
    className,
  );
  if (href) {
    return (
      <Link href={href} className={classes} aria-label={ariaLabel}>
        {content}
      </Link>
    );
  }
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={classes} aria-label={ariaLabel}>
        {content}
      </button>
    );
  }
  return <div className={classes}>{content}</div>;
}

/** Par "etiqueta → valor" para detalles y documentos. */
export function KeyValue({
  label,
  children,
  className,
}: {
  label: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-baseline justify-between gap-4 py-2.5", className)}>
      <dt className="shrink-0 text-[0.9375rem] text-fg-muted">{label}</dt>
      <dd className="min-w-0 text-right text-[0.9375rem] font-semibold text-fg">{children}</dd>
    </div>
  );
}

/** Pantalla o lista vacía: explica qué va a aparecer ahí y, si corresponde, cómo empezar. */
export function EmptyState({
  icon: Icon,
  title,
  children,
  action,
  className,
}: {
  icon?: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  title: React.ReactNode;
  children?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center rounded-2xl border border-dashed border-line px-6 py-10 text-center", className)}>
      {Icon ? <Icon className="size-8 text-fg-subtle" strokeWidth={1.5} aria-hidden /> : null}
      <p className="mt-3 text-base font-semibold text-fg">{title}</p>
      {children ? <p className="mt-1 max-w-xs text-[0.9375rem] leading-snug text-fg-muted">{children}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

/** Iniciales de una persona en un círculo, para reconocerla rápido en una lista. */
export function Initials({ name, className }: { name: string; className?: string }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toLocaleUpperCase("es-AR"))
    .join("");
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-11 shrink-0 place-items-center rounded-full border border-line bg-field text-[0.9375rem] font-semibold text-fg",
        className,
      )}
    >
      {initials || "?"}
    </span>
  );
}

/** Copia un texto y lo confirma en el mismo botón y con un aviso. */
export function CopyButton({
  text,
  children,
  copiedLabel = "Copiado",
  toastMessage,
  ...props
}: Omit<React.ComponentProps<typeof Button>, "onClick"> & {
  text: string;
  copiedLabel?: string;
  toastMessage?: string;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      {...props}
      onClick={async () => {
        const ok = await copyText(text);
        if (!ok) {
          toast.error("No se pudo copiar. Mantené apretado el texto y elegí Copiar.");
          return;
        }
        setCopied(true);
        if (toastMessage) toast.success(toastMessage);
        window.setTimeout(() => setCopied(false), 2400);
      }}
    >
      {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
      <span aria-live="polite">{copied ? copiedLabel : children}</span>
    </Button>
  );
}

/** Encabezado de una pantalla interna: volver, título y acción opcional. */
export function PageHeader({
  title,
  subtitle,
  backHref,
  right,
  className,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  backHref?: string;
  right?: React.ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("mb-6 flex items-start gap-2", className)}>
      {backHref ? (
        <Link
          href={backHref}
          aria-label="Volver"
          className="-ml-3 grid size-12 shrink-0 place-items-center rounded-xl text-fg hover:bg-field"
        >
          <ArrowLeft className="size-6" aria-hidden />
        </Link>
      ) : null}
      <div className="min-w-0 flex-1 py-1.5">
        <h1 className="text-2xl leading-tight font-semibold text-fg">{title}</h1>
        {subtitle ? <p className="mt-1 text-[0.9375rem] leading-snug text-fg-muted">{subtitle}</p> : null}
      </div>
      {right ? <div className="shrink-0">{right}</div> : null}
    </header>
  );
}
