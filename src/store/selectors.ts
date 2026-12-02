/**
 * Datos derivados (lo que en producción serían vistas o queries).
 * Funciones puras sobre `DemoData` + "hoy".
 */
import {
  describeAllocation,
  evaluateCommission,
  getInstallmentStatus,
  sortInstallments,
  summarizeOperation,
  type CommissionEvaluation,
  type OperationSummary,
} from "@/lib/business-rules";
import { maskDni } from "@/lib/codes";
import { addDays, isoToDayKey, startOfWeek } from "@/lib/dates";
import { addByCurrency, emptyByCurrency, type MoneyByCurrency } from "@/lib/money";
import type {
  CashHandover,
  Commission,
  Currency,
  Customer,
  DayKey,
  DebtFreeCertificate,
  Installment,
  InstallmentStatus,
  Operation,
  Payment,
  PaymentAllocation,
  Product,
  ProductPlan,
  SellerProduct,
  TeamMember,
} from "@/types/domain";
import type { DemoData } from "./demo-data";

export function fullName(person: { firstName: string; lastName: string } | undefined | null): string {
  if (!person) return "—";
  return `${person.firstName} ${person.lastName}`.trim();
}

export function teamMember(data: DemoData, id: string | null): TeamMember | undefined {
  return id ? data.team.find((m) => m.id === id) : undefined;
}

export function customerById(data: DemoData, id: string): Customer | undefined {
  return data.customers.find((c) => c.id === id);
}

export function sellers(data: DemoData): TeamMember[] {
  return data.team.filter((m) => m.role === "seller" && m.active);
}

export function installmentsOf(data: DemoData, operationId: string): Installment[] {
  return sortInstallments(data.installments.filter((i) => i.operationId === operationId));
}

export function validPayments(data: DemoData): Payment[] {
  return data.payments.filter((p) => p.status === "valid");
}

export function paymentTotal(payment: Payment): number {
  return payment.amountCents + payment.lateFeeCents;
}

// ---------------------------------------------------------------------------
// Plata en mano
// ---------------------------------------------------------------------------

export interface MoneyInHandRow {
  collectorId: string;
  collector: TeamMember | undefined;
  payments: Payment[];
  total: MoneyByCurrency;
  cash: MoneyByCurrency;
  transfer: MoneyByCurrency;
}

export function moneyInHandByCollector(data: DemoData): MoneyInHandRow[] {
  const rows = new Map<string, MoneyInHandRow>();
  for (const payment of validPayments(data)) {
    if (payment.reconciliationStatus !== "unreconciled") continue;
    let row = rows.get(payment.collectedById);
    if (!row) {
      row = {
        collectorId: payment.collectedById,
        collector: teamMember(data, payment.collectedById),
        payments: [],
        total: emptyByCurrency(),
        cash: emptyByCurrency(),
        transfer: emptyByCurrency(),
      };
      rows.set(payment.collectedById, row);
    }
    const total = paymentTotal(payment);
    row.payments.push(payment);
    addByCurrency(row.total, payment.currency, total);
    addByCurrency(payment.method === "cash" ? row.cash : row.transfer, payment.currency, total);
  }
  return [...rows.values()].sort((a, b) => b.total.ARS - a.total.ARS);
}

export function moneyInHandTotal(data: DemoData): { total: MoneyByCurrency; count: number } {
  const total = emptyByCurrency();
  let count = 0;
  for (const row of moneyInHandByCollector(data)) {
    total.ARS += row.total.ARS;
    total.USD += row.total.USD;
    count += row.payments.length;
  }
  return { total, count };
}

export function pendingOwnerTransfers(data: DemoData): Payment[] {
  return validPayments(data).filter((p) => p.reconciliationStatus === "pending_owner_verification");
}

// ---------------------------------------------------------------------------
// Operaciones
// ---------------------------------------------------------------------------

export interface OperationRow {
  operation: Operation;
  customer: Customer | undefined;
  seller: TeamMember | undefined;
  installments: Installment[];
  summary: OperationSummary;
}

export function operationRow(data: DemoData, operation: Operation, today: DayKey): OperationRow {
  const installments = installmentsOf(data, operation.id);
  return {
    operation,
    customer: customerById(data, operation.customerId),
    seller: teamMember(data, operation.sellerId),
    installments,
    summary: summarizeOperation(installments, today),
  };
}

export function operationRows(data: DemoData, today: DayKey): OperationRow[] {
  return [...data.operations]
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
    .map((operation) => operationRow(data, operation, today));
}

export function matchesQuery(customer: Customer | undefined, query: string): boolean {
  const q = query.trim().toLocaleLowerCase("es-AR").normalize("NFD").replace(/\p{Diacritic}/gu, "");
  if (!q) return true;
  if (!customer) return false;
  const name = `${customer.firstName} ${customer.lastName}`
    .toLocaleLowerCase("es-AR")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");
  const digits = q.replace(/\D/g, "");
  return name.includes(q) || (digits.length >= 3 && customer.dni.includes(digits));
}

export interface AgendaItem extends OperationRow {
  /** Cuota más vieja sin pagar. */
  installment: Installment;
  status: InstallmentStatus;
  kind: "overdue" | "today" | "upcoming";
}

/** Cobros vencidos, de hoy y de los próximos 7 días (una fila por operación). */
export function agenda(
  data: DemoData,
  today: DayKey,
  options: { sellerId?: string; query?: string } = {},
): { overdue: AgendaItem[]; today: AgendaItem[]; upcoming: AgendaItem[] } {
  const result = { overdue: [] as AgendaItem[], today: [] as AgendaItem[], upcoming: [] as AgendaItem[] };
  const horizon = addDays(today, 7);
  for (const operation of data.operations) {
    if (operation.status !== "active") continue;
    if (options.sellerId && operation.sellerId !== options.sellerId) continue;
    const row = operationRow(data, operation, today);
    if (options.query && !matchesQuery(row.customer, options.query)) continue;
    const next = row.summary.nextInstallment;
    if (!next) continue;
    const item: AgendaItem = {
      ...row,
      installment: next,
      status: getInstallmentStatus(next, today),
      kind: next.dueDate < today ? "overdue" : next.dueDate === today ? "today" : "upcoming",
    };
    if (item.kind === "upcoming" && next.dueDate > horizon) continue;
    result[item.kind].push(item);
  }
  result.overdue.sort((a, b) => (a.installment.dueDate < b.installment.dueDate ? -1 : 1));
  result.upcoming.sort((a, b) => (a.installment.dueDate < b.installment.dueDate ? -1 : 1));
  return result;
}

// ---------------------------------------------------------------------------
// KPIs del Dueño
// ---------------------------------------------------------------------------

export interface OwnerKpis {
  capitalOnStreet: MoneyByCurrency;
  collectedToday: MoneyByCurrency;
  collectedWeek: MoneyByCurrency;
  dueToday: { count: number; amount: MoneyByCurrency };
  overdue: { count: number; amount: MoneyByCurrency };
}

export function ownerKpis(data: DemoData, today: DayKey): OwnerKpis {
  const kpis: OwnerKpis = {
    capitalOnStreet: emptyByCurrency(),
    collectedToday: emptyByCurrency(),
    collectedWeek: emptyByCurrency(),
    dueToday: { count: 0, amount: emptyByCurrency() },
    overdue: { count: 0, amount: emptyByCurrency() },
  };
  const activeIds = new Map(data.operations.filter((o) => o.status === "active").map((o) => [o.id, o]));
  for (const installment of data.installments) {
    const operation = activeIds.get(installment.operationId);
    if (!operation) continue;
    const remaining = Math.max(0, installment.amountCents - installment.paidCents);
    if (remaining === 0) continue;
    addByCurrency(kpis.capitalOnStreet, operation.currency, remaining);
    if (installment.dueDate === today) {
      kpis.dueToday.count += 1;
      addByCurrency(kpis.dueToday.amount, operation.currency, remaining);
    } else if (installment.dueDate < today) {
      kpis.overdue.count += 1;
      addByCurrency(kpis.overdue.amount, operation.currency, remaining);
    }
  }
  const weekStart = startOfWeek(today);
  for (const payment of validPayments(data)) {
    const day = isoToDayKey(payment.createdAt);
    if (day === today) addByCurrency(kpis.collectedToday, payment.currency, paymentTotal(payment));
    if (day >= weekStart && day <= today) addByCurrency(kpis.collectedWeek, payment.currency, paymentTotal(payment));
  }
  return kpis;
}

// ---------------------------------------------------------------------------
// Comisiones
// ---------------------------------------------------------------------------

export interface CommissionRow {
  commission: Commission;
  operation: Operation | undefined;
  customer: Customer | undefined;
  seller: TeamMember | undefined;
  evaluation: CommissionEvaluation;
}

export function commissionRows(data: DemoData): CommissionRow[] {
  return data.commissions
    .map((commission) => {
      const operation = data.operations.find((o) => o.id === commission.operationId);
      const evaluation: CommissionEvaluation = operation
        ? evaluateCommission({
            commission,
            operation,
            installments: installmentsOf(data, operation.id),
            allocations: data.allocations,
            payments: data.payments,
            nameOf: (id) => teamMember(data, id)?.firstName ?? "el cobrador",
          })
        : { status: commission.status, reason: "" };
      return {
        commission,
        operation,
        customer: operation ? customerById(data, operation.customerId) : undefined,
        seller: teamMember(data, commission.sellerId),
        evaluation,
      };
    })
    .sort((a, b) => (a.commission.createdAt < b.commission.createdAt ? 1 : -1));
}

export function commissionTotals(rows: CommissionRow[], status: Commission["status"]): MoneyByCurrency {
  const total = emptyByCurrency();
  for (const row of rows) if (row.commission.status === status) addByCurrency(total, row.commission.currency, row.commission.amountCents);
  return total;
}

// ---------------------------------------------------------------------------
// Detalle de operación / recibos
// ---------------------------------------------------------------------------

export interface PaymentWithAllocations {
  payment: Payment;
  allocations: PaymentAllocation[];
  collector: TeamMember | undefined;
}

export function paymentsOf(data: DemoData, operationId: string): PaymentWithAllocations[] {
  return data.payments
    .filter((p) => p.operationId === operationId)
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
    .map((payment) => ({
      payment,
      allocations: data.allocations.filter((a) => a.paymentId === payment.id),
      collector: teamMember(data, payment.collectedById),
    }));
}

export function certificateOf(data: DemoData, operationId: string): DebtFreeCertificate | undefined {
  return [...data.certificates].reverse().find((c) => c.operationId === operationId && c.status === "valid");
}

/** Saldo de la operación justo después de un pago (para el recibo). */
export function outstandingAfterPayment(data: DemoData, payment: Payment): number {
  const operation = data.operations.find((o) => o.id === payment.operationId);
  if (!operation) return 0;
  const paidUntil = data.payments
    .filter((p) => p.operationId === operation.id && p.status === "valid" && p.createdAt <= payment.createdAt)
    .reduce((sum, p) => sum + p.amountCents, 0);
  return Math.max(0, operation.totalCents - paidUntil);
}

export function customerOperations(data: DemoData, customerId: string, today: DayKey): OperationRow[] {
  return data.operations
    .filter((o) => o.customerId === customerId && o.status !== "rejected" && o.status !== "cancelled")
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
    .map((o) => operationRow(data, o, today));
}

/** Saldo pendiente de un cliente por moneda. */
export function customerBalance(data: DemoData, customerId: string, today: DayKey): {
  outstanding: MoneyByCurrency;
  overdue: MoneyByCurrency;
  activeCount: number;
} {
  const outstanding = emptyByCurrency();
  const overdue = emptyByCurrency();
  let activeCount = 0;
  for (const row of customerOperations(data, customerId, today)) {
    if (row.operation.status !== "active") continue;
    activeCount += 1;
    addByCurrency(outstanding, row.operation.currency, row.summary.outstandingCents);
    addByCurrency(overdue, row.operation.currency, row.summary.overdueCents);
  }
  return { outstanding, overdue, activeCount };
}

export function currencyOf(data: DemoData, operationId: string): Currency {
  return data.operations.find((o) => o.id === operationId)?.currency ?? "ARS";
}

// ---------------------------------------------------------------------------
// Catálogo
// ---------------------------------------------------------------------------

export interface CatalogItem<P> {
  product: P;
  plans: ProductPlan[];
}

function plansOf(data: DemoData, productId: string): ProductPlan[] {
  return data.plans.filter((plan) => plan.productId === productId);
}

/** Catálogo completo del dueño, con costo y unidades vendidas. */
export function ownerCatalog(data: DemoData): (CatalogItem<Product> & { soldCount: number })[] {
  return data.products.map((product) => ({
    product,
    plans: plansOf(data, product.id),
    soldCount: data.operations.filter((o) => o.productId === product.id && o.type === "sale").length,
  }));
}

/**
 * Catálogo del vendedor: solo productos activos y SIN el costo de compra.
 * El costo se saca acá, no en la pantalla: el dato directamente no llega al vendedor.
 */
export function sellerCatalog(data: DemoData): CatalogItem<SellerProduct>[] {
  return data.products
    .filter((product) => product.active)
    .map((product) => {
      const { costCents: _cost, ...withoutCost } = product;
      void _cost;
      return { product: withoutCost, plans: plansOf(data, product.id) };
    });
}

// ---------------------------------------------------------------------------
// Ganancia (solo la ve el dueño)
// ---------------------------------------------------------------------------

/** Venta: total financiado − costo al momento de vender. Préstamo: total a devolver − plata entregada. */
export function operationProfitCents(operation: Operation): number {
  return operation.type === "loan"
    ? operation.totalCents - operation.principalCents
    : operation.totalCents - (operation.itemCostCents ?? 0);
}

/** Ganancia estimada de las operaciones activas, por moneda. */
export function estimatedProfit(data: DemoData): MoneyByCurrency {
  const total = emptyByCurrency();
  for (const operation of data.operations) {
    if (operation.status !== "active") continue;
    addByCurrency(total, operation.currency, operationProfitCents(operation));
  }
  return total;
}

// ---------------------------------------------------------------------------
// Bandeja del dueño
// ---------------------------------------------------------------------------

export interface PaymentContext {
  payment: Payment;
  operation: Operation | undefined;
  customer: Customer | undefined;
  collector: TeamMember | undefined;
}

export function paymentContext(data: DemoData, payment: Payment): PaymentContext {
  const operation = data.operations.find((o) => o.id === payment.operationId);
  return {
    payment,
    operation,
    customer: customerById(data, payment.customerId),
    collector: teamMember(data, payment.collectedById),
  };
}

export interface OwnerInbox {
  transfers: PaymentContext[];
  loans: OperationRow[];
  count: number;
}

/** Lo que espera una decisión del dueño: transferencias por confirmar y préstamos por aprobar. */
export function ownerInbox(data: DemoData, today: DayKey): OwnerInbox {
  const transfers = pendingOwnerTransfers(data).map((payment) => paymentContext(data, payment));
  const loans = data.operations
    .filter((o) => o.status === "pending_approval")
    .sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1))
    .map((operation) => operationRow(data, operation, today));
  return { transfers, loans, count: transfers.length + loans.length };
}

/** Operaciones activas de un cliente a las que les falta plata (para elegir cuál cobrar). */
export function collectibleOperations(data: DemoData, customerId: string, today: DayKey): OperationRow[] {
  return customerOperations(data, customerId, today).filter(
    (row) => row.operation.status === "active" && row.summary.outstandingCents > 0,
  );
}

// ---------------------------------------------------------------------------
// Rendiciones y comisiones por persona
// ---------------------------------------------------------------------------

export interface HandoverRow {
  handover: CashHandover;
  collector: TeamMember | undefined;
  receivedBy: TeamMember | undefined;
  paymentCount: number;
  /** Pagos de esta rendición que se anularon después (la rendición no se toca). */
  voidedAfter: Payment[];
}

export function handoverRows(data: DemoData, collectorId?: string): HandoverRow[] {
  return data.handovers
    .filter((h) => !collectorId || h.collectorId === collectorId)
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
    .map((handover) => ({
      handover,
      collector: teamMember(data, handover.collectorId),
      receivedBy: teamMember(data, handover.receivedById),
      paymentCount: handover.paymentIds.length,
      voidedAfter: data.payments.filter((p) => handover.paymentIds.includes(p.id) && p.status === "voided"),
    }));
}

export function sellerCommissions(data: DemoData, sellerId: string): CommissionRow[] {
  return commissionRows(data).filter((row) => row.commission.sellerId === sellerId);
}

/** Transferencias que el vendedor mandó directo al dueño y siguen esperando confirmación. */
export function awaitingOwnerBy(data: DemoData, collectorId: string): PaymentContext[] {
  return pendingOwnerTransfers(data)
    .filter((payment) => payment.collectedById === collectorId)
    .map((payment) => paymentContext(data, payment));
}

// ---------------------------------------------------------------------------
// Recibo
// ---------------------------------------------------------------------------

export interface ReceiptLine {
  installmentNumber: number;
  amountCents: number;
  /** El pago dejó esa cuota en cero. */
  settled: boolean;
}

export interface ReceiptView extends PaymentContext {
  lines: ReceiptLine[];
  /** "Saldaste Cuota 2 y adelantaste USD 20 de Cuota 3": lo mismo que se dijo el día del cobro. */
  description: string;
  /** Lo imputado a cuotas + el recargo cobrado. */
  totalCents: number;
  /** Recargo que se sugirió y no se cobró. */
  forgivenCents: number;
  outstandingAfterCents: number;
  /** Con este pago se terminó de pagar la operación. */
  completed: boolean;
  certificate: DebtFreeCertificate | undefined;
  handover: CashHandover | undefined;
}

/** Todo lo que necesita el recibo, tomado de la foto que guardó el pago (no del estado de hoy). */
export function receiptView(data: DemoData, paymentId: string): ReceiptView | null {
  const payment = data.payments.find((p) => p.id === paymentId);
  if (!payment) return null;
  const context = paymentContext(data, payment);
  const installments = new Map(data.installments.map((i) => [i.id, i]));
  const allocations = data.allocations
    .filter((a) => a.paymentId === payment.id)
    .sort((a, b) => a.installmentNumber - b.installmentNumber);
  const paidDay = isoToDayKey(payment.createdAt);
  const completed = payment.outstandingAfterCents === 0;
  return {
    ...context,
    lines: allocations.map((a) => ({
      installmentNumber: a.installmentNumber,
      amountCents: a.amountCents,
      settled: a.settled,
    })),
    description: describeAllocation(
      allocations.map((a) => ({
        installmentNumber: a.installmentNumber,
        amountCents: a.amountCents,
        settles: a.settled,
        dueDate: installments.get(a.installmentId)?.dueDate ?? paidDay,
      })),
      payment.currency,
      paidDay,
    ),
    totalCents: paymentTotal(payment),
    forgivenCents: Math.max(0, payment.lateFeeSuggestedCents - payment.lateFeeCents),
    outstandingAfterCents: payment.outstandingAfterCents,
    completed,
    certificate: completed ? latestCertificate(data, payment.operationId) : undefined,
    handover: payment.handoverId ? data.handovers.find((h) => h.id === payment.handoverId) : undefined,
  };
}

// ---------------------------------------------------------------------------
// Certificado de Libre de Deuda
// ---------------------------------------------------------------------------

/** El último certificado de una operación, vigente o revocado. */
export function latestCertificate(data: DemoData, operationId: string): DebtFreeCertificate | undefined {
  return [...data.certificates].reverse().find((c) => c.operationId === operationId);
}

export interface CertificateView {
  certificate: DebtFreeCertificate;
  operation: Operation | undefined;
  customer: Customer | undefined;
  /** "Raúl Fernández" */
  holderName: string;
  /** "**.***.412": lo único que se muestra del DNI en la verificación pública. */
  dniMasked: string;
}

/** Busca un certificado por su código (sin importar mayúsculas ni espacios). Null si no existe. */
export function certificateByCode(data: DemoData, code: string): CertificateView | null {
  const normalized = code.trim().toUpperCase().replace(/\s+/g, "");
  const certificate = data.certificates.find((c) => c.code === normalized);
  if (!certificate) return null;
  const customer = customerById(data, certificate.customerId);
  return {
    certificate,
    operation: data.operations.find((o) => o.id === certificate.operationId),
    customer,
    holderName: fullName(customer),
    dniMasked: customer ? maskDni(customer.dni) : "—",
  };
}

// ---------------------------------------------------------------------------
// Portal del cliente
// ---------------------------------------------------------------------------

export interface CustomerNext {
  row: OperationRow;
  installment: Installment;
  status: InstallmentStatus;
  /** Lo que falta de esa cuota. */
  owedCents: number;
}

/** La cuota que el cliente tiene que pagar primero, entre todas sus operaciones activas. */
export function customerNextInstallment(data: DemoData, customerId: string, today: DayKey): CustomerNext | null {
  let best: CustomerNext | null = null;
  for (const row of collectibleOperations(data, customerId, today)) {
    const installment = row.summary.nextInstallment;
    if (!installment) continue;
    if (best && best.installment.dueDate <= installment.dueDate) continue;
    best = {
      row,
      installment,
      status: getInstallmentStatus(installment, today),
      owedCents: Math.max(0, installment.amountCents - installment.paidCents),
    };
  }
  return best;
}

/** Recibos válidos de un cliente, del más nuevo al más viejo. */
export function customerReceipts(data: DemoData, customerId: string): PaymentContext[] {
  return data.payments
    .filter((p) => p.customerId === customerId && p.status === "valid")
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
    .map((payment) => paymentContext(data, payment));
}

/** Lo que hay que cobrarle hoy a una operación: lo vencido + lo que vence hoy, o la próxima cuota. */
export function owedNowCents(row: OperationRow): number {
  if (row.summary.dueNowCents > 0) return row.summary.dueNowCents;
  const next = row.summary.nextInstallment;
  return next ? Math.max(0, next.amountCents - next.paidCents) : 0;
}
