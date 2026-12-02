import { cn } from "@/lib/utils";
import { formatMoney, type MoneyByCurrency } from "@/lib/money";
import type { Currency } from "@/types/domain";

/** Importe con cifras tabulares. */
export function Money({
  cents,
  currency,
  className,
}: {
  cents: number;
  currency: Currency;
  className?: string;
}) {
  return <span className={cn("num whitespace-nowrap", className)}>{formatMoney(cents, currency)}</span>;
}

/**
 * Montos por moneda SIN mezclar: muestra ARS y USD por separado (o "$ 0" si no hay nada).
 */
export function MoneyPair({
  value,
  className,
  usdClassName,
  stacked = false,
}: {
  value: MoneyByCurrency;
  className?: string;
  usdClassName?: string;
  stacked?: boolean;
}) {
  const showUsd = value.USD !== 0;
  const showArs = value.ARS !== 0 || !showUsd;
  return (
    <span className={cn("inline-flex flex-wrap items-baseline gap-x-2.5", stacked && "flex-col gap-y-0.5", className)}>
      {showArs ? <Money cents={value.ARS} currency="ARS" /> : null}
      {showArs && showUsd && !stacked ? (
        <span aria-hidden className="text-fg-faint">
          +
        </span>
      ) : null}
      {showUsd ? <Money cents={value.USD} currency="USD" className={usdClassName} /> : null}
    </span>
  );
}
