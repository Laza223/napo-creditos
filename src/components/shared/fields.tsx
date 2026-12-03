"use client";

import { ChevronDown, CircleAlert } from "lucide-react";
import type * as React from "react";
import { useId } from "react";
import { cn } from "@/lib/utils";

const CONTROL =
  "w-full rounded-xl border border-line bg-surface px-4 text-[1.0625rem] text-fg transition-colors placeholder:text-fg-subtle focus:border-ink disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-danger";

/** Campo de formulario: etiqueta arriba, ayuda o error abajo. El error dice qué pasó y cómo se arregla. */
export function Field({
  label,
  hint,
  error,
  optional = false,
  children,
  className,
}: {
  label: React.ReactNode;
  hint?: React.ReactNode;
  error?: string | null;
  optional?: boolean;
  /** Recibe el id para el control y el id del texto de ayuda. */
  children: (ids: { id: string; describedBy: string | undefined; invalid: boolean }) => React.ReactNode;
  className?: string;
}) {
  const id = useId();
  const helpId = `${id}-help`;
  const hasHelp = Boolean(error || hint);
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-[0.9375rem] font-semibold text-fg">
        {label}
        {optional ? <span className="ml-1.5 font-normal text-fg-subtle">(opcional)</span> : null}
      </label>
      {children({ id, describedBy: hasHelp ? helpId : undefined, invalid: Boolean(error) })}
      {error ? (
        <p id={helpId} className="flex items-start gap-1.5 text-[0.875rem] leading-snug font-medium text-danger-text">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          {error}
        </p>
      ) : hint ? (
        <p id={helpId} className="text-[0.875rem] leading-snug text-fg-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function TextInput({ className, ...props }: React.ComponentProps<"input">) {
  return <input className={cn(CONTROL, "h-13", className)} {...props} />;
}

export function TextArea({ className, ...props }: React.ComponentProps<"textarea">) {
  return <textarea rows={3} className={cn(CONTROL, "min-h-24 resize-none py-3 leading-snug", className)} {...props} />;
}

/** Selector nativo: en el celular abre la rueda o lista del sistema, que todos conocen. */
export function NativeSelect({ className, children, ...props }: React.ComponentProps<"select">) {
  return (
    <span className="relative block">
      <select className={cn(CONTROL, "h-13 appearance-none pr-11", className)} {...props}>
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-4 size-5 -translate-y-1/2 text-fg-subtle" aria-hidden />
    </span>
  );
}

/** Opciones excluyentes a la vista (2 a 4). La elegida queda en contraste de marca. */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  ariaLabel,
  className,
}: {
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: React.ReactNode; disabled?: boolean }[];
  ariaLabel: string;
  className?: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={cn("grid gap-1 rounded-xl border border-line bg-surface p-1", className)}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={option.disabled}
            onClick={() => onChange(option.value)}
            className={cn(
              "min-h-11 rounded-lg px-2 py-1 text-[0.9375rem] leading-tight font-semibold transition-colors disabled:opacity-45",
              selected ? "bg-ink text-on-ink" : "text-fg-muted hover:bg-field hover:text-fg",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/** Opciones excluyentes con explicación: cada una dice qué pasa si la elegís. */
export function ChoiceList<T extends string>({
  value,
  onChange,
  options,
  ariaLabel,
  className,
}: {
  value: T;
  onChange: (value: T) => void;
  options: {
    value: T;
    label: React.ReactNode;
    hint?: React.ReactNode;
    icon?: React.ComponentType<{ className?: string }>;
  }[];
  ariaLabel: string;
  className?: string;
}) {
  return (
    <div role="radiogroup" aria-label={ariaLabel} className={cn("flex flex-col gap-2", className)}>
      {options.map(({ value: optionValue, label, hint, icon: Icon }) => {
        const selected = optionValue === value;
        return (
          <button
            key={optionValue}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(optionValue)}
            className={cn(
              "flex min-h-14 items-center gap-3 rounded-xl border px-4 py-2.5 text-left transition-colors",
              selected ? "border-ink bg-field" : "border-line hover:bg-field",
            )}
          >
            {Icon ? <Icon className={cn("size-6 shrink-0", selected ? "text-fg" : "text-fg-subtle")} /> : null}
            <span className="min-w-0 flex-1">
              <span className="block text-base font-semibold text-fg">{label}</span>
              {hint ? <span className="block text-[0.875rem] leading-snug text-fg-muted">{hint}</span> : null}
            </span>
            <span
              aria-hidden
              className={cn(
                "grid size-6 shrink-0 place-items-center rounded-full border-2",
                selected ? "border-ink" : "border-line",
              )}
            >
              {selected ? <span className="size-3 rounded-full bg-ink" /> : null}
            </span>
          </button>
        );
      })}
    </div>
  );
}
