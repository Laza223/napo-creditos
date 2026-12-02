/**
 * Reglas de negocio puras de NAPO CRÉDITOS.
 *
 * Sin estado, sin fechas implícitas ("hoy" siempre llega como parámetro) y sin efectos.
 * Las usa el store de la demo y son las mismas que van a usar las server actions con
 * Supabase + Drizzle.
 */
import { addDays, addMonths, diffDays, isoToDayKey } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import type {
  Commission,
  Currency,
  DayKey,
  Frequency,
  Installment,
  InstallmentStatus,
  LateFeeSettings,
  Operation,
  Payment,
  PaymentAllocation,
} from "@/types/domain";

export type Result<T> = ({ ok: true } & T) | { ok: false; error: string };

// ---------------------------------------------------------------------------
// Etiquetas
// ---------------------------------------------------------------------------

export const FREQUENCY_LABEL: Record<Frequency, string> = {
  weekly: "Semanal",
  biweekly: "Quincenal",
  monthly: "Mensual",
};

/** "semanales", "quincenales", "mensuales" (para "6 cuotas semanales"). */
export const FREQUENCY_PLURAL: Record<Frequency, string> = {
  weekly: "semanales",
  biweekly: "quincenales",
  monthly: "mensuales",
};

export function installmentLabel(number: number): string {
  return number === 0 ? "Entrega inicial" : `Cuota ${number}`;
}

// ---------------------------------------------------------------------------
// Cronograma de cuotas
// ---------------------------------------------------------------------------

/** Vencimiento de la cuota `index` (0 = primera) contando desde la primera. */
export function dueDateFor(firstDue: DayKey, frequency: Frequency, index: number): DayKey {
  switch (frequency) {
    case "weekly":
      return addDays(firstDue, 7 * index);
    case "biweekly":
      return addDays(firstDue, 15 * index);
    case "monthly":
      return addMonths(firstDue, index);
  }
}

/** Primer vencimiento por defecto: un período después de la fecha de inicio. */
export function defaultFirstDue(start: DayKey, frequency: Frequency): DayKey {
  return dueDateFor(start, frequency, 1);
}

export interface ScheduleInput {
  operationId: string;
  totalCents: number;
  downPaymentCents: number;
  installmentsCount: number;
  frequency: Frequency;
  /** Día de la operación: vence la entrega inicial. */
  startDate: DayKey;
  /** Primer vencimiento de cuota. Por defecto, un período después del inicio. */
  firstDueDate?: DayKey;
  /** Vencimientos a mano, uno por cuota (plan 100% manual). Gana sobre `firstDueDate`. */
  dueDates?: DayKey[];
  newId: () => string;
}

/** Valor de cada cuota: partes iguales y el resto de la división va a la última. */
export function splitInstallments(financedCents: number, count: number): number[] {
  const base = Math.floor(financedCents / count);
  const amounts = Array.from({ length: count }, () => base);
  amounts[count - 1] = financedCents - base * (count - 1);
  return amounts;
}

export function buildInstallmentSchedule(input: ScheduleInput): Result<{ installments: Installment[] }> {
  const { totalCents, downPaymentCents, installmentsCount, frequency, startDate } = input;
  if (!Number.isSafeInteger(totalCents) || totalCents <= 0) {
    return { ok: false, error: "El total a pagar tiene que ser mayor a cero." };
  }
  if (!Number.isInteger(installmentsCount) || installmentsCount < 1) {
    return { ok: false, error: "Tiene que haber al menos 1 cuota." };
  }
  if (downPaymentCents < 0 || downPaymentCents >= totalCents) {
    return { ok: false, error: "La entrega tiene que ser menor al total." };
  }
  const financed = totalCents - downPaymentCents;
  if (financed < installmentsCount) {
    return { ok: false, error: "El monto a financiar es muy chico para esa cantidad de cuotas." };
  }
  if (input.dueDates && input.dueDates.length !== installmentsCount) {
    return { ok: false, error: "Tiene que haber un vencimiento por cada cuota." };
  }

  // Sin primer vencimiento explícito se cuenta desde el inicio (así "31/01 + 2 meses" da 31/03
  // y no arrastra el 28 de febrero).
  const dueOf = (index: number): DayKey =>
    input.dueDates?.[index] ??
    (input.firstDueDate
      ? dueDateFor(input.firstDueDate, frequency, index)
      : dueDateFor(startDate, frequency, index + 1));
  const installments: Installment[] = [];
  if (downPaymentCents > 0) {
    installments.push({
      id: input.newId(),
      operationId: input.operationId,
      number: 0,
      dueDate: startDate,
      amountCents: downPaymentCents,
      paidCents: 0,
    });
  }
  splitInstallments(financed, installmentsCount).forEach((amountCents, index) => {
    installments.push({
      id: input.newId(),
      operationId: input.operationId,
      number: index + 1,
      dueDate: dueOf(index),
      amountCents,
      paidCents: 0,
    });
  });
  return { ok: true, installments };
}

/** Valor de la cuota "típica" de un plan (para mostrar "6 cuotas de USD 130"). */
export function planInstallmentCents(plan: {
  totalCents: number;
  downPaymentCents: number;
  installmentsCount: number;
}): number {
  return Math.floor((plan.totalCents - plan.downPaymentCents) / Math.max(1, plan.installmentsCount));
}

// ---------------------------------------------------------------------------
// Estado de cuotas
// ---------------------------------------------------------------------------

export function remainingCents(installment: Installment): number {
  return Math.max(0, installment.amountCents - installment.paidCents);
}

/** Pagada > Vencida > Parcial > Pendiente. */
export function getInstallmentStatus(installment: Installment, today: DayKey): InstallmentStatus {
  if (installment.paidCents >= installment.amountCents) return "paid";
  if (installment.dueDate < today) return "overdue";
  if (installment.paidCents > 0) return "partial";
  return "pending";
}

export function sortInstallments(installments: Installment[]): Installment[] {
  return [...installments].sort((a, b) => a.number - b.number);
}

export interface OperationSummary {
  paidCents: number;
  outstandingCents: number;
  /** Cuotas (sin la entrega) pagadas al 100%. */
  paidCount: number;
  totalCount: number;
  nextInstallment: Installment | null;
  overdueCount: number;
  overdueCents: number;
  /** Lo que hay que cobrar hoy: vencido + lo que vence hoy. */
  dueNowCents: number;
  progress: number;
}

export function summarizeOperation(installments: Installment[], today: DayKey): OperationSummary {
  const sorted = sortInstallments(installments);
  let paidCents = 0;
  let outstandingCents = 0;
  let paidCount = 0;
  let totalCount = 0;
  let overdueCount = 0;
  let overdueCents = 0;
  let dueNowCents = 0;
  let nextInstallment: Installment | null = null;
  let totalCents = 0;

  for (const installment of sorted) {
    const remaining = remainingCents(installment);
    totalCents += installment.amountCents;
    paidCents += Math.min(installment.paidCents, installment.amountCents);
    outstandingCents += remaining;
    if (installment.number > 0) {
      totalCount += 1;
      if (remaining === 0) paidCount += 1;
    }
    if (remaining > 0) {
      if (!nextInstallment) nextInstallment = installment;
      if (installment.dueDate < today) {
        overdueCount += 1;
        overdueCents += remaining;
      }
      if (installment.dueDate <= today) dueNowCents += remaining;
    }
  }

  return {
    paidCents,
    outstandingCents,
    paidCount,
    totalCount,
    nextInstallment,
    overdueCount,
    overdueCents,
    dueNowCents,
    progress: totalCents ? paidCents / totalCents : 0,
  };
}

// ---------------------------------------------------------------------------
// Imputación FIFO de pagos
// ---------------------------------------------------------------------------

export interface AllocationDraft {
  installmentId: string;
  installmentNumber: number;
  amountCents: number;
  /** Lo que faltaba de esa cuota antes de este pago. */
  remainingBeforeCents: number;
  /** El pago dejó la cuota en cero. */
  settles: boolean;
  dueDate: DayKey;
}

/**
 * Imputa un pago de la cuota más vieja a la más nueva.
 * Ej.: debe $15.000 de Cuota 2 y $35.000 de Cuota 3, paga $40.000 →
 * $15.000 a Cuota 2 (saldada) y $25.000 a Cuota 3 (quedan $10.000).
 * No acepta pagar más que el saldo total de la operación.
 */
export function allocatePaymentFIFO(
  installments: Installment[],
  amountCents: number,
): Result<{ allocations: AllocationDraft[]; outstandingAfterCents: number }> {
  if (!Number.isSafeInteger(amountCents) || amountCents <= 0) {
    return { ok: false, error: "El monto a cobrar tiene que ser mayor a cero." };
  }
  const sorted = sortInstallments(installments);
  const outstanding = sorted.reduce((sum, installment) => sum + remainingCents(installment), 0);
  if (amountCents > outstanding) {
    return {
      ok: false,
      error: "El monto supera lo que falta pagar de toda la operación.",
    };
  }

  let left = amountCents;
  const allocations: AllocationDraft[] = [];
  for (const installment of sorted) {
    if (left === 0) break;
    const remaining = remainingCents(installment);
    if (remaining === 0) continue;
    const applied = Math.min(remaining, left);
    allocations.push({
      installmentId: installment.id,
      installmentNumber: installment.number,
      amountCents: applied,
      remainingBeforeCents: remaining,
      settles: applied === remaining,
      dueDate: installment.dueDate,
    });
    left -= applied;
  }
  return { ok: true, allocations, outstandingAfterCents: outstanding - amountCents };
}

function joinSpanish(parts: string[]): string {
  if (parts.length <= 1) return parts[0] ?? "";
  return `${parts.slice(0, -1).join(", ")} y ${parts[parts.length - 1]}`;
}

/**
 * "Saldaste Cuota 2 y adelantaste $ 10.000 de Cuota 3".
 * `today` decide si un pago parcial es "adelanto" (cuota que todavía no venció) o "pago a cuenta".
 */
export function describeAllocation(
  allocations: Pick<AllocationDraft, "installmentNumber" | "amountCents" | "settles" | "dueDate">[],
  currency: Currency,
  today: DayKey,
): string {
  const settled = allocations.filter((a) => a.settles).map((a) => installmentLabel(a.installmentNumber));
  const partial = allocations.filter((a) => !a.settles);
  const parts: string[] = [];
  if (settled.length) {
    parts.push(`saldaste ${joinSpanish(settled)}`);
  }
  for (const allocation of partial) {
    const verb = allocation.dueDate > today ? "adelantaste" : "pagaste";
    parts.push(`${verb} ${formatMoney(allocation.amountCents, currency)} de ${installmentLabel(allocation.installmentNumber)}`);
  }
  const sentence = joinSpanish(parts);
  return sentence.charAt(0).toUpperCase() + sentence.slice(1);
}

// ---------------------------------------------------------------------------
// Recargo por atraso (opcional, siempre perdonable)
// ---------------------------------------------------------------------------

export interface LateFeeLine {
  installmentNumber: number;
  daysLate: number;
  weeks: number;
  feeCents: number;
}

/** Semanas o fracción: 1 día tarde = 1 semana; 8 días = 2 semanas. */
export function weeksLate(daysLate: number): number {
  return daysLate <= 0 ? 0 : Math.ceil(daysLate / 7);
}

/**
 * Recargo sugerido sobre lo que falta de cada cuota vencida.
 * Según la regla del dueño se cobra una sola vez (`per: "once"`) o por cada semana o
 * fracción de atraso (`per: "week"`). Se redondea hacia arriba a pesos/dólares enteros.
 * No toca el cronograma: va aparte en el recibo y siempre se puede perdonar.
 */
export function computeLateFee(
  installments: Installment[],
  settings: LateFeeSettings,
  currency: Currency,
  today: DayKey,
): { totalCents: number; lines: LateFeeLine[] } {
  if (!settings.enabled) return { totalCents: 0, lines: [] };
  const lines: LateFeeLine[] = [];
  for (const installment of sortInstallments(installments)) {
    const remaining = remainingCents(installment);
    if (remaining === 0 || installment.number === 0) continue;
    const daysLate = diffDays(installment.dueDate, today);
    const weeks = weeksLate(daysLate);
    if (weeks === 0) continue;
    const times = settings.per === "week" ? weeks : 1;
    const raw =
      settings.mode === "percent"
        ? (remaining * settings.percentBps * times) / 10_000
        : settings.fixedCents[currency] * times;
    const feeCents = Math.ceil(raw / 100) * 100;
    if (feeCents > 0) lines.push({ installmentNumber: installment.number, daysLate, weeks, feeCents });
  }
  return { totalCents: lines.reduce((sum, line) => sum + line.feeCents, 0), lines };
}

/** "5% una sola vez", "$ 5.000 por semana de atraso": la regla en criollo. */
/**
 * Recargo que falta cobrar por el atraso actual: el sugerido menos lo que ya se cobró de recargo
 * en pagos válidos hechos después de que venció la cuota impaga más vieja. Así un cliente que
 * paga una cuota vencida en dos partes no paga el recargo dos veces.
 */
export function pendingLateFee(
  installments: Installment[],
  payments: Pick<Payment, "operationId" | "status" | "lateFeeCents" | "createdAt">[],
  settings: LateFeeSettings,
  currency: Currency,
  today: DayKey,
): { totalCents: number; alreadyChargedCents: number; lines: LateFeeLine[] } {
  const fee = computeLateFee(installments, settings, currency, today);
  const overdue = sortInstallments(installments).find(
    (i) => i.number !== 0 && remainingCents(i) > 0 && i.dueDate < today,
  );
  if (!overdue) return { totalCents: 0, alreadyChargedCents: 0, lines: [] };
  const alreadyChargedCents = payments
    .filter((p) => p.operationId === overdue.operationId && p.status === "valid" && isoToDayKey(p.createdAt) > overdue.dueDate)
    .reduce((sum, p) => sum + p.lateFeeCents, 0);
  return { totalCents: Math.max(0, fee.totalCents - alreadyChargedCents), alreadyChargedCents, lines: fee.lines };
}

export function describeLateFeeRule(settings: LateFeeSettings, currency: Currency): string {
  if (!settings.enabled) return "Sin recargo por atraso";
  const amount =
    settings.mode === "percent"
      ? `${String(settings.percentBps / 100).replace(".", ",")}%`
      : formatMoney(settings.fixedCents[currency], currency);
  return settings.per === "week" ? `${amount} por semana de atraso` : `${amount} una sola vez`;
}

// ---------------------------------------------------------------------------
// Comisiones antifraude: "la primera cuota es para el vendedor"
// ---------------------------------------------------------------------------

export interface CommissionEvaluation {
  /** Estado que corresponde según las reglas (una liquidada queda liquidada). */
  status: Commission["status"];
  reason: string;
}

/**
 * La comisión se habilita SOLO cuando la Cuota 1 está pagada al 100% y todo lo que se
 * imputó a la Cuota 1 viene de pagos válidos y ya rendidos (`reconciled`).
 * El Dueño puede habilitarla antes por excepción (con motivo) o liquidarla.
 */
export function evaluateCommission(args: {
  commission: Commission;
  operation: Operation;
  installments: Installment[];
  allocations: PaymentAllocation[];
  payments: Payment[];
  nameOf: (memberId: string) => string;
}): CommissionEvaluation {
  const { commission, operation, installments, allocations, payments, nameOf } = args;
  const currency = operation.currency;

  if (commission.status === "paid") {
    return { status: "paid", reason: "Comisión liquidada al vendedor." };
  }
  if (commission.overrideReason) {
    return { status: "eligible", reason: `Habilitada a mano: ${commission.overrideReason}` };
  }
  if (operation.status === "pending_approval") {
    return { status: "pending", reason: "El préstamo todavía espera la aprobación del dueño." };
  }
  if (operation.status === "rejected" || operation.status === "cancelled") {
    return { status: "pending", reason: "La operación no está activa." };
  }

  const first = installments.find((i) => i.operationId === operation.id && i.number === 1);
  if (!first) return { status: "pending", reason: "La operación no tiene Cuota 1." };

  const remaining = remainingCents(first);
  if (first.paidCents === 0) {
    return { status: "pending", reason: "Todavía no se pagó la Cuota 1." };
  }
  if (remaining > 0) {
    return {
      status: "pending",
      reason: `Cuota 1 con pago parcial: faltan ${formatMoney(remaining, currency)}.`,
    };
  }

  const paymentById = new Map(payments.map((p) => [p.id, p]));
  const toReconcile = new Map<string, number>();
  let awaitingOwner = 0;
  for (const allocation of allocations) {
    if (allocation.installmentId !== first.id) continue;
    const payment = paymentById.get(allocation.paymentId);
    if (!payment || payment.status !== "valid") continue;
    if (payment.reconciliationStatus === "unreconciled") {
      toReconcile.set(
        payment.collectedById,
        (toReconcile.get(payment.collectedById) ?? 0) + allocation.amountCents,
      );
    } else if (payment.reconciliationStatus === "pending_owner_verification") {
      awaitingOwner += allocation.amountCents;
    }
  }

  if (toReconcile.size > 0) {
    const pieces = [...toReconcile.entries()].map(
      ([collectorId, cents]) => `${formatMoney(cents, currency)} de ${nameOf(collectorId)}`,
    );
    return {
      status: "pending",
      reason: `Cuota 1 pagada al 100%, pero falta rendir ${joinSpanish(pieces)}.`,
    };
  }
  if (awaitingOwner > 0) {
    return {
      status: "pending",
      reason: `Cuota 1 pagada al 100%, pero falta confirmar una transferencia de ${formatMoney(awaitingOwner, currency)} al dueño.`,
    };
  }
  return { status: "eligible", reason: "Cuota 1 pagada al 100% y rendida." };
}
