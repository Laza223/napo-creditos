"use client";

import { useState } from "react";
import { centsToInput, currencySymbol, formatMoneyInput, parseMoneyInput } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { Currency } from "@/types/domain";

/**
 * Input de plata: teclado numérico, separador de miles en vivo y valor en centavos.
 */
export function MoneyInput({
  id,
  valueCents,
  onChangeCents,
  currency,
  size = "md",
  placeholder = "0",
  className,
  invalid = false,
  ariaLabel,
}: {
  id?: string;
  valueCents: number | null;
  onChangeCents: (cents: number | null) => void;
  currency: Currency;
  size?: "md" | "lg" | "xl";
  placeholder?: string;
  className?: string;
  invalid?: boolean;
  ariaLabel?: string;
}) {
  const [text, setText] = useState(() => (valueCents ? centsToInput(valueCents) : ""));
  const [lastCents, setLastCents] = useState(valueCents);

  // Si el valor cambia desde afuera (por ejemplo, un chip "Saldar todo"), se refleja en el texto.
  if (valueCents !== lastCents) {
    setLastCents(valueCents);
    if (valueCents !== parseMoneyInput(text)) setText(valueCents ? centsToInput(valueCents) : "");
  }

  return (
    <div
      className={cn(
        "flex items-center rounded-xl border bg-surface transition-colors focus-within:border-focus focus-within:ring-3 focus-within:ring-ring/25",
        invalid ? "border-danger" : "border-line",
        size === "xl" ? "h-20 px-5" : size === "lg" ? "h-14 px-4" : "h-12 px-3.5",
        className,
      )}
    >
      <span
        className={cn(
          "shrink-0 font-medium text-fg-subtle",
          size === "xl" ? "text-2xl" : size === "lg" ? "text-lg" : "text-base",
        )}
      >
        {currencySymbol(currency)}
      </span>
      <input
        id={id}
        inputMode="decimal"
        autoComplete="off"
        aria-label={ariaLabel}
        aria-invalid={invalid || undefined}
        value={text}
        placeholder={placeholder}
        onChange={(event) => {
          const formatted = formatMoneyInput(event.target.value);
          setText(formatted);
          const cents = parseMoneyInput(formatted);
          setLastCents(cents);
          onChangeCents(cents);
        }}
        className={cn(
          "num w-full min-w-0 bg-transparent pl-2 font-semibold text-ink outline-none placeholder:text-fg-faint",
          size === "xl" ? "text-4xl" : size === "lg" ? "text-2xl" : "text-lg",
        )}
      />
    </div>
  );
}
