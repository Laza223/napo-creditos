/**
 * Fechas: instantes en UTC (ISO) y "días" calendario (`YYYY-MM-DD`) en hora de Buenos Aires.
 * Base: alquilacerca/src/lib/dates.ts.
 */
import type { DayKey, IsoDateTime } from "@/types/domain";

export const APP_TIME_ZONE = "America/Argentina/Buenos_Aires";

const MONTHS = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
] as const;

const WEEKDAYS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"] as const;

type ZonedParts = { year: number; month: number; day: number; hour: number; minute: number };

const partsFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: APP_TIME_ZONE,
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  hourCycle: "h23",
});

function zonedParts(date: Date): ZonedParts {
  const parts: Record<string, string> = {};
  for (const part of partsFormatter.formatToParts(date)) parts[part.type] = part.value;
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
  };
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/** "2026-12-02": el día de Buenos Aires que contiene ese instante. */
export function dayKey(date: Date): DayKey {
  const { year, month, day } = zonedParts(date);
  return `${year}-${pad(month)}-${pad(day)}`;
}

function parseDayKey(key: DayKey): { year: number; month: number; day: number } {
  const [y, m, d] = key.split("-").map(Number);
  return { year: y ?? 1970, month: m ?? 1, day: d ?? 1 };
}

function utcNoon(key: DayKey): Date {
  const { year, month, day } = parseDayKey(key);
  return new Date(Date.UTC(year, month - 1, day, 12));
}

function fromUtcNoon(date: Date): DayKey {
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

export function addDays(key: DayKey, days: number): DayKey {
  const date = utcNoon(key);
  date.setUTCDate(date.getUTCDate() + days);
  return fromUtcNoon(date);
}

/** Mismo día N meses después; si ese mes es más corto, el último día. */
export function addMonths(key: DayKey, months: number): DayKey {
  const { year, month, day } = parseDayKey(key);
  const targetMonthIndex = month - 1 + months;
  const lastDay = new Date(Date.UTC(year, targetMonthIndex + 1, 0, 12)).getUTCDate();
  const date = new Date(Date.UTC(year, targetMonthIndex, Math.min(day, lastDay), 12));
  return fromUtcNoon(date);
}

/** Días de `from` a `to` (positivo si `to` es posterior). */
export function diffDays(from: DayKey, to: DayKey): number {
  return Math.round((utcNoon(to).getTime() - utcNoon(from).getTime()) / 86_400_000);
}

/** Lunes de la semana de ese día. */
export function startOfWeek(key: DayKey): DayKey {
  const weekday = utcNoon(key).getUTCDay();
  return addDays(key, -((weekday + 6) % 7));
}

/** "07/11". */
export function formatDayShort(key: DayKey): string {
  const { month, day } = parseDayKey(key);
  return `${pad(day)}/${pad(month)}`;
}

/** "07/11/2026". */
export function formatDayNumeric(key: DayKey): string {
  const { year, month, day } = parseDayKey(key);
  return `${pad(day)}/${pad(month)}/${year}`;
}

/** "viernes 5 de diciembre". Con `withYear`: "… de 2026". */
export function formatDayLong(key: DayKey, options: { withYear?: boolean; weekday?: boolean } = {}): string {
  const { year, month, day } = parseDayKey(key);
  const weekday = WEEKDAYS[utcNoon(key).getUTCDay()];
  const base = `${day} de ${MONTHS[month - 1]}`;
  const withWeekday = options.weekday === false ? base : `${weekday} ${base}`;
  return options.withYear ? `${withWeekday} de ${year}` : withWeekday;
}

/**
 * Frase humana de vencimiento:
 * "Vence hoy", "Vence mañana", "Vence este viernes 5 de diciembre", "Vence el 12/12",
 * "Venció ayer", "Venció hace 3 días".
 */
export function dueLabel(due: DayKey, today: DayKey): string {
  const days = diffDays(today, due);
  if (days === 0) return "Vence hoy";
  if (days === 1) return "Vence mañana";
  if (days > 1 && days < 7) return `Vence este ${formatDayLong(due)}`;
  if (days >= 7) return `Vence el ${formatDayShort(due)}`;
  if (days === -1) return "Venció ayer";
  return `Venció hace ${-days} días`;
}

/** "07/11/2026 14:05" en hora de Buenos Aires. */
export function formatDateTime(iso: IsoDateTime): string {
  const { year, month, day, hour, minute } = zonedParts(new Date(iso));
  return `${pad(day)}/${pad(month)}/${year} ${pad(hour)}:${pad(minute)}`;
}

/** "14:05" en hora de Buenos Aires. */
export function formatTime(iso: IsoDateTime): string {
  const { hour, minute } = zonedParts(new Date(iso));
  return `${pad(hour)}:${pad(minute)}`;
}

/** Día de Buenos Aires de un instante ISO. */
export function isoToDayKey(iso: IsoDateTime): DayKey {
  return dayKey(new Date(iso));
}

/** Instante ISO para un día de Buenos Aires a cierta hora (para armar datos de ejemplo). */
export function dayKeyToIso(key: DayKey, hour = 12, minute = 0): IsoDateTime {
  const { year, month, day } = parseDayKey(key);
  // Buenos Aires es UTC-3 todo el año (sin horario de verano desde 2009).
  return new Date(Date.UTC(year, month - 1, day, hour + 3, minute)).toISOString();
}
