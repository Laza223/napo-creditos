/**
 * Plata: SIEMPRE centavos enteros, con su moneda al lado. ARS y USD nunca se suman.
 * Formato argentino: `$ 1.200.000`, `$ 1.200.000,50`, `USD 500`.
 */
import type { Currency } from "@/types/domain";

export type MoneyByCurrency = Record<Currency, number>;

export const CURRENCIES: readonly Currency[] = ["ARS", "USD"] as const;

export function emptyByCurrency(): MoneyByCurrency {
  return { ARS: 0, USD: 0 };
}

export function assertCents(cents: number): void {
  if (!Number.isSafeInteger(cents)) {
    throw new Error(`Los importes van en centavos enteros; llegó ${cents}`);
  }
}

function groupThousands(digits: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/** `formatMoney(120_000_00, "ARS")` → `"$ 1.200.000"`. Decimales solo si los hay. */
export function formatMoney(cents: number, currency: Currency): string {
  assertCents(cents);
  const negative = cents < 0;
  const abs = Math.abs(cents);
  const units = Math.floor(abs / 100);
  const rest = abs % 100;
  const body = groupThousands(String(units)) + (rest ? `,${String(rest).padStart(2, "0")}` : "");
  const sign = negative ? "-" : "";
  return currency === "USD" ? `${sign}USD ${body}` : `${sign}$ ${body}`;
}

/** El monto partido en signo, símbolo y cifra, para dibujar el símbolo más chico que el número. */
export function splitMoney(cents: number, currency: Currency): { sign: string; symbol: string; body: string } {
  assertCents(cents);
  const abs = Math.abs(cents);
  const units = Math.floor(abs / 100);
  const rest = abs % 100;
  return {
    sign: cents < 0 ? "-" : "",
    symbol: currencySymbol(currency),
    body: groupThousands(String(units)) + (rest ? `,${String(rest).padStart(2, "0")}` : ""),
  };
}

/** Símbolo para prefijar un input: "$" o "USD". */
export function currencySymbol(currency: Currency): string {
  return currency === "USD" ? "USD" : "$";
}

/** Pesos o dólares enteros → centavos. */
export function toCents(units: number): number {
  return Math.round(units * 100);
}

/**
 * Lee un monto escrito por una persona ("45.000", "$ 45000", "1.250,50") y lo devuelve en centavos.
 * El punto es separador de miles y la coma, de decimales (como se escribe en Argentina).
 */
export function parseMoneyInput(input: string): number | null {
  const cleaned = input.replace(/[^\d,]/g, "");
  if (!cleaned) return null;
  const [intPart = "", decPart = ""] = cleaned.split(",");
  const units = intPart ? Number(intPart) : 0;
  const decimals = Number((decPart + "00").slice(0, 2));
  const cents = units * 100 + decimals;
  return Number.isSafeInteger(cents) ? cents : null;
}

/** Texto para un input mientras se escribe: "45000" → "45.000"; respeta la coma decimal. */
export function formatMoneyInput(raw: string): string {
  const cleaned = raw.replace(/[^\d,]/g, "");
  if (!cleaned) return "";
  const commaIndex = cleaned.indexOf(",");
  const intDigits = (commaIndex === -1 ? cleaned : cleaned.slice(0, commaIndex)).replace(
    /^0+(?=\d)/,
    "",
  );
  const grouped = groupThousands(intDigits || "0");
  if (commaIndex === -1) return grouped;
  const decimals = cleaned.slice(commaIndex + 1).replace(/,/g, "").slice(0, 2);
  return `${grouped},${decimals}`;
}

/** Centavos → texto editable ("4500000" → "45.000"). */
export function centsToInput(cents: number): string {
  if (!cents) return "";
  const units = Math.floor(cents / 100);
  const rest = cents % 100;
  return groupThousands(String(units)) + (rest ? `,${String(rest).padStart(2, "0")}` : "");
}

export function addByCurrency(target: MoneyByCurrency, currency: Currency, cents: number): void {
  target[currency] += cents;
}

/** "$ 185.000 y USD 50": las dos monedas nombradas una al lado de la otra, nunca sumadas. */
export function formatByCurrency(money: MoneyByCurrency): string {
  const parts = CURRENCIES.filter((currency) => money[currency] !== 0).map((currency) =>
    formatMoney(money[currency], currency),
  );
  if (parts.length === 0) return formatMoney(0, "ARS");
  return parts.join(" y ");
}

export function hasAny(money: MoneyByCurrency): boolean {
  return money.ARS !== 0 || money.USD !== 0;
}
