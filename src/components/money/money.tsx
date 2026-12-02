import { CURRENCIES, splitMoney, type MoneyByCurrency } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { Currency } from "@/types/domain";

/**
 * Un monto. La cifra es la protagonista y el símbolo ("$", "USD") va más chico al lado.
 * Siempre con dígitos del mismo ancho para que las columnas no bailen.
 */
export function Money({
  cents,
  currency,
  className,
}: {
  cents: number;
  currency: Currency;
  className?: string;
}) {
  const { sign, symbol, body } = splitMoney(cents, currency);
  return (
    <span className={cn("num whitespace-nowrap", className)}>
      {sign}
      <span className="mr-[0.22em] text-[0.62em] font-medium opacity-75">{symbol}</span>
      {body}
    </span>
  );
}

/**
 * Pesos y dólares, cada uno en su renglón. Nunca se suman ni se unen con un "+".
 * Si no hay nada en ninguna moneda muestra "$ 0".
 */
export function MoneyStack({
  value,
  className,
  rowClassName,
}: {
  value: MoneyByCurrency;
  className?: string;
  rowClassName?: string;
}) {
  const rows = CURRENCIES.filter((currency) => value[currency] !== 0);
  return (
    <span className={cn("flex flex-col", className)}>
      {rows.length === 0 ? (
        <Money cents={0} currency="ARS" className={rowClassName} />
      ) : (
        rows.map((currency) => (
          <Money key={currency} cents={value[currency]} currency={currency} className={rowClassName} />
        ))
      )}
    </span>
  );
}
