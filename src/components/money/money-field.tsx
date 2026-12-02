"use client";

import { Delete } from "lucide-react";
import { useState } from "react";
import { centsToInput, currencySymbol, formatMoneyInput, parseMoneyInput } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { Currency } from "@/types/domain";

/**
 * Campo de plata: separador de miles en vivo y valor en centavos.
 * Con `keypad` el teclado del celular no se abre (lo reemplaza <Keypad />).
 */
export function MoneyField({
  id,
  valueCents,
  onChangeCents,
  currency,
  size = "md",
  placeholder = "0",
  className,
  invalid = false,
  ariaLabel,
  describedBy,
  keypad = false,
  autoFocus = false,
}: {
  id?: string;
  valueCents: number | null;
  onChangeCents: (cents: number | null) => void;
  currency: Currency;
  size?: "md" | "xl";
  placeholder?: string;
  className?: string;
  invalid?: boolean;
  ariaLabel?: string;
  describedBy?: string;
  keypad?: boolean;
  autoFocus?: boolean;
}) {
  const [text, setText] = useState(() => (valueCents ? centsToInput(valueCents) : ""));
  const [lastCents, setLastCents] = useState(valueCents);

  // Si el valor cambia desde afuera (un atajo "Todo", el teclado propio), se refleja en el texto.
  if (valueCents !== lastCents) {
    setLastCents(valueCents);
    if (valueCents !== parseMoneyInput(text)) setText(valueCents ? centsToInput(valueCents) : "");
  }

  return (
    <div
      className={cn(
        "flex items-center rounded-xl border bg-surface transition-colors focus-within:border-ink",
        invalid ? "border-danger" : "border-line",
        size === "xl" ? "h-20 px-5" : "h-13 px-4",
        className,
      )}
    >
      <span className={cn("shrink-0 font-medium text-fg-muted", size === "xl" ? "text-2xl" : "text-[1.0625rem]")}>
        {currencySymbol(currency)}
      </span>
      <input
        id={id}
        inputMode={keypad ? "none" : "decimal"}
        autoComplete="off"
        autoFocus={autoFocus}
        aria-label={ariaLabel}
        aria-describedby={describedBy}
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
          "num w-full min-w-0 bg-transparent pl-2.5 font-semibold text-fg outline-none placeholder:text-fg-faint",
          size === "xl" ? "text-[2.5rem]" : "text-[1.0625rem]",
        )}
      />
    </div>
  );
}

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ",", "0", "del"] as const;
export type KeypadKey = (typeof KEYS)[number];

/** Aplica una tecla del teclado propio a un monto en centavos (respeta coma decimal y hasta 2 decimales). */
export function applyKeyToCents(cents: number | null, key: KeypadKey, hasComma: boolean): { text: string } {
  const current = cents ? centsToInput(cents) : "";
  const base = hasComma && !current.includes(",") ? `${current || "0"},` : current;
  if (key === "del") return { text: base.slice(0, -1) };
  if (key === ",") return { text: base.includes(",") ? base : `${base || "0"},` };
  return { text: base + key };
}

/** Teclado numérico propio: teclas grandes, sin saltos de pantalla, usable con una mano. */
export function Keypad({
  onKey,
  comma = true,
  className,
}: {
  onKey: (key: KeypadKey) => void;
  /** Los códigos (DNI, PIN) no llevan coma. */
  comma?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("grid grid-cols-3 gap-2", className)} data-vaul-no-drag>
      {KEYS.map((key) => {
        if (key === "," && !comma) return <span key={key} aria-hidden />;
        return (
          <button
            key={key}
            type="button"
            onClick={() => onKey(key)}
            aria-label={key === "del" ? "Borrar" : key === "," ? "Coma" : key}
            className="num grid h-14 place-items-center rounded-xl border border-hairline bg-surface text-2xl font-semibold text-fg transition-colors active:bg-field"
          >
            {key === "del" ? <Delete className="size-6" aria-hidden /> : key}
          </button>
        );
      })}
    </div>
  );
}
