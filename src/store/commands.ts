/**
 * Comandos de negocio: transiciones puras `(datos, entrada, contexto) → datos nuevos + resultado`.
 *
 * El store de Zustand solo los llama y guarda el resultado. Cuando se conecte Supabase,
 * cada comando pasa a ser una server action con una transacción de Drizzle: la validación
 * y las reglas son las mismas.
 */
import {
  allocatePaymentFIFO,
  buildInstallmentSchedule,
  describeAllocation,
  evaluateCommission,
  remainingCents,
  summarizeOperation,
  type AllocationDraft,
} from "@/lib/business-rules";
import { formatSequence, generateCertificateCode, generatePin, normalizeArPhone } from "@/lib/codes";
import { dayKey } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import type {
  BrandSettings,
  CashHandover,
  Commission,
  CommissionStatus,
  Currency,
  Customer,
  DayKey,
  DebtFreeCertificate,
  Frequency,
  Installment,
  Operation,
  Payment,
  PaymentAllocation,
  PaymentMethod,
  Product,
  ProductCategory,
  ProductPlan,
  StockMovement,
} from "@/types/domain";
import type { CommandContext, DemoData } from "./demo-data";

export interface CommissionChange {
  commissionId: string;
  sellerId: string;
  operationId: string;
  from: CommissionStatus;
  to: CommissionStatus;
  amountCents: number;
  currency: Currency;
}

export type CommandResult<T = object> =
  | ({ ok: true; data: DemoData; commissionChanges: CommissionChange[] } & T)
  | { ok: false; error: string };

function fail(error: string): { ok: false; error: string } {
  return { ok: false, error };
}

function memberName(data: DemoData, id: string): string {
  const member = data.team.find((m) => m.id === id);
  return member ? member.firstName : "el cobrador";
}

function touch(data: DemoData): DemoData {
  return { ...data, dirty: true };
}

// ---------------------------------------------------------------------------
// Comisiones
// ---------------------------------------------------------------------------

/** Re-evalúa comisiones (todas o las de ciertas operaciones) y devuelve las que cambiaron. */
export function reevaluateCommissions(
  data: DemoData,
  now: Date,
  operationIds?: string[],
): { data: DemoData; changes: CommissionChange[] } {
  const changes: CommissionChange[] = [];
  const scope = operationIds ? new Set(operationIds) : null;
  const commissions = data.commissions.map((commission) => {
    if (scope && !scope.has(commission.operationId)) return commission;
    if (commission.status === "paid") return commission;
    const operation = data.operations.find((o) => o.id === commission.operationId);
    if (!operation) return commission;
    const evaluation = evaluateCommission({
      commission,
      operation,
      installments: data.installments.filter((i) => i.operationId === operation.id),
      allocations: data.allocations,
      payments: data.payments,
      nameOf: (id) => memberName(data, id),
    });
    if (evaluation.status === commission.status) return commission;
    changes.push({
      commissionId: commission.id,
      sellerId: commission.sellerId,
      operationId: commission.operationId,
      from: commission.status,
      to: evaluation.status,
      amountCents: commission.amountCents,
      currency: commission.currency,
    });
    return {
      ...commission,
      status: evaluation.status,
      eligibleAt: evaluation.status === "eligible" ? now.toISOString() : null,
    };
  });
  return { data: changes.length ? { ...data, commissions } : data, changes };
}

function createCommission(data: DemoData, operation: Operation, ctx: CommandContext): DemoData {
  if (!operation.sellerId || operation.commissionCents === null || operation.commissionCents <= 0) {
    return data;
  }
  if (data.commissions.some((c) => c.operationId === operation.id)) return data;
  const commission: Commission = {
    id: ctx.newId(),
    operationId: operation.id,
    sellerId: operation.sellerId,
    currency: operation.currency,
    amountCents: operation.commissionCents,
    status: "pending",
    eligibleAt: null,
    paidAt: null,
    overrideReason: null,
    overriddenById: null,
    createdAt: ctx.now.toISOString(),
  };
  return { ...data, commissions: [...data.commissions, commission] };
}

// ---------------------------------------------------------------------------
// Catálogo
// ---------------------------------------------------------------------------

export interface PlanInput {
  id?: string;
  downPaymentCents: number;
  installmentsCount: number;
  totalCents: number;
  frequency: Frequency;
}

export interface ProductInput {
  name: string;
  category: ProductCategory;
  currency: Currency;
  identifierLabel: string | null;
  identifier: string | null;
  costCents: number;
  imageDataUrl: string | null;
  description: string | null;
  active: boolean;
  plans: PlanInput[];
}

function validateProduct(input: ProductInput): string | null {
  if (!input.name.trim()) return "Poné el nombre del producto.";
  if (input.costCents < 0) return "El costo no puede ser negativo.";
  if (input.plans.length === 0) return "Cargá al menos un plan de cuotas.";
  for (const [index, plan] of input.plans.entries()) {
    const n = index + 1;
    if (plan.installmentsCount < 1) return `Plan ${n}: tiene que tener al menos 1 cuota.`;
    if (plan.totalCents <= 0) return `Plan ${n}: falta el precio total final.`;
    if (plan.downPaymentCents < 0 || plan.downPaymentCents >= plan.totalCents) {
      return `Plan ${n}: la entrega inicial tiene que ser menor al precio total final.`;
    }
  }
  return null;
}

function buildPlans(productId: string, plans: PlanInput[], ctx: CommandContext): ProductPlan[] {
  return plans.map((plan) => ({
    id: plan.id ?? ctx.newId(),
    productId,
    downPaymentCents: plan.downPaymentCents,
    installmentsCount: plan.installmentsCount,
    totalCents: plan.totalCents,
    frequency: plan.frequency,
  }));
}

export function createProduct(
  data: DemoData,
  input: ProductInput & { initialStock: number },
  ctx: CommandContext,
): CommandResult<{ product: Product }> {
  if (ctx.actor.role !== "owner") return fail("Solo el dueño puede cargar productos.");
  const error = validateProduct(input);
  if (error) return fail(error);
  if (!Number.isInteger(input.initialStock) || input.initialStock < 0) {
    return fail("El stock inicial tiene que ser 0 o más.");
  }
  const product: Product = {
    id: ctx.newId(),
    name: input.name.trim(),
    category: input.category,
    currency: input.currency,
    identifierLabel: input.identifier ? input.identifierLabel : null,
    identifier: input.identifier?.trim() || null,
    costCents: input.costCents,
    stock: input.initialStock,
    active: input.active,
    imageDataUrl: input.imageDataUrl,
    description: input.description?.trim() || null,
    createdAt: ctx.now.toISOString(),
  };
  const movement: StockMovement = {
    id: ctx.newId(),
    productId: product.id,
    delta: input.initialStock,
    stockAfter: input.initialStock,
    reason: "alta",
    note: "Stock inicial",
    operationId: null,
    actorId: ctx.actor.id,
    createdAt: ctx.now.toISOString(),
  };
  return {
    ok: true,
    product,
    commissionChanges: [],
    data: touch({
      ...data,
      products: [...data.products, product],
      plans: [...data.plans, ...buildPlans(product.id, input.plans, ctx)],
      stockMovements: [...data.stockMovements, movement],
    }),
  };
}

export function updateProduct(
  data: DemoData,
  input: ProductInput & { id: string },
  ctx: CommandContext,
): CommandResult<{ product: Product }> {
  if (ctx.actor.role !== "owner") return fail("Solo el dueño puede editar productos.");
  const current = data.products.find((p) => p.id === input.id);
  if (!current) return fail("No encontramos ese producto.");
  const error = validateProduct(input);
  if (error) return fail(error);
  if (input.currency !== current.currency && data.operations.some((o) => o.productId === current.id)) {
    return fail("Este producto ya tiene ventas: no se le puede cambiar la moneda. Cargalo como producto nuevo.");
  }
  const product: Product = {
    ...current,
    name: input.name.trim(),
    category: input.category,
    currency: input.currency,
    identifierLabel: input.identifier ? input.identifierLabel : null,
    identifier: input.identifier?.trim() || null,
    costCents: input.costCents,
    imageDataUrl: input.imageDataUrl,
    description: input.description?.trim() || null,
    active: input.active,
  };
  return {
    ok: true,
    product,
    commissionChanges: [],
    data: touch({
      ...data,
      products: data.products.map((p) => (p.id === product.id ? product : p)),
      plans: [
        ...data.plans.filter((plan) => plan.productId !== product.id),
        ...buildPlans(product.id, input.plans, ctx),
      ],
    }),
  };
}

export function adjustStock(
  data: DemoData,
  input: { productId: string; delta: number; note: string | null },
  ctx: CommandContext,
): CommandResult<{ product: Product }> {
  if (ctx.actor.role !== "owner") return fail("Solo el dueño puede ajustar el stock.");
  const current = data.products.find((p) => p.id === input.productId);
  if (!current) return fail("No encontramos ese producto.");
  if (!Number.isInteger(input.delta) || input.delta === 0) return fail("El ajuste tiene que ser distinto de cero.");
  const stock = current.stock + input.delta;
  if (stock < 0) return fail("El stock no puede quedar negativo.");
  const product = { ...current, stock };
  const movement: StockMovement = {
    id: ctx.newId(),
    productId: product.id,
    delta: input.delta,
    stockAfter: stock,
    reason: "ajuste",
    note: input.note?.trim() || null,
    operationId: null,
    actorId: ctx.actor.id,
    createdAt: ctx.now.toISOString(),
  };
  return {
    ok: true,
    product,
    commissionChanges: [],
    data: touch({
      ...data,
      products: data.products.map((p) => (p.id === product.id ? product : p)),
      stockMovements: [...data.stockMovements, movement],
    }),
  };
}

// ---------------------------------------------------------------------------
// Clientes
// ---------------------------------------------------------------------------

export interface CustomerInput {
  firstName: string;
  lastName: string;
  dni: string;
  phone: string;
  address: string | null;
  notes: string | null;
}

export function createCustomer(
  data: DemoData,
  input: CustomerInput,
  ctx: CommandContext,
): CommandResult<{ customer: Customer }> {
  const dni = input.dni.replace(/\D/g, "");
  if (!input.firstName.trim() || !input.lastName.trim()) return fail("Poné nombre y apellido.");
  if (dni.length < 7 || dni.length > 8) return fail("Revisá el DNI: son 7 u 8 números.");
  if (data.customers.some((c) => c.dni === dni)) return fail("Ya hay un cliente con ese DNI.");
  const phone = normalizeArPhone(input.phone);
  if (!phone) return fail("Revisá el celular: va con código de área, sin 0 y sin 15. Ej.: 2323 412345");
  const customer: Customer = {
    id: ctx.newId(),
    firstName: input.firstName.trim(),
    lastName: input.lastName.trim(),
    dni,
    phone,
    address: input.address?.trim() || null,
    pin: generatePin(ctx.random),
    notes: input.notes?.trim() || null,
    createdById: ctx.actor.id,
    createdAt: ctx.now.toISOString(),
  };
  return {
    ok: true,
    customer,
    commissionChanges: [],
    data: touch({ ...data, customers: [...data.customers, customer] }),
  };
}

export function resetCustomerPin(
  data: DemoData,
  input: { customerId: string },
  ctx: CommandContext,
): CommandResult<{ customer: Customer }> {
  if (ctx.actor.role !== "owner") return fail("Solo el dueño puede cambiar el código de un cliente.");
  const current = data.customers.find((c) => c.id === input.customerId);
  if (!current) return fail("No encontramos ese cliente.");
  let pin = generatePin(ctx.random);
  while (pin === current.pin) pin = generatePin(ctx.random);
  const customer = { ...current, pin };
  return {
    ok: true,
    customer,
    commissionChanges: [],
    data: touch({ ...data, customers: data.customers.map((c) => (c.id === customer.id ? customer : c)) }),
  };
}

// ---------------------------------------------------------------------------
// Operaciones
// ---------------------------------------------------------------------------

function nextOperationCode(data: DemoData): { code: string; counter: number } {
  const counter = data.counters.operation + 1;
  return { code: formatSequence("OP", counter, 4), counter };
}

/** Plan armado a mano en el momento de vender (solo el dueño). */
export interface CustomPlanInput {
  downPaymentCents: number;
  installmentsCount: number;
  totalCents: number;
  frequency: Frequency;
  /** Vencimientos a mano, uno por cuota. */
  dueDates?: DayKey[];
}

export interface SaleInput {
  customerId: string;
  productId: string;
  /** Plan del catálogo. Null si el dueño arma un plan a medida con `customPlan`. */
  planId: string | null;
  customPlan?: CustomPlanInput | null;
  sellerId: string | null;
  /** Solo se respeta si la carga el dueño: un vendedor no fija su propia comisión. */
  commissionCents?: number | null;
  /** IMEI / patente / serie de la unidad que se entrega. Por defecto, el del producto. */
  itemIdentifier?: string | null;
  downPaymentMethod: PaymentMethod;
  notes?: string | null;
}

/** Comisión acordada: por defecto la Cuota 1; solo el dueño puede poner otro monto. */
function agreedCommission(
  ctx: CommandContext,
  sellerId: string | null,
  requested: number | null | undefined,
  firstInstallmentCents: number,
): number | null {
  if (!sellerId) return null;
  if (ctx.actor.role === "owner" && requested !== null && requested !== undefined) {
    return Math.max(0, requested);
  }
  return firstInstallmentCents;
}

export function createSale(
  data: DemoData,
  input: SaleInput,
  ctx: CommandContext,
): CommandResult<{ operation: Operation; downPayment: PaymentOutcome | null }> {
  const customer = data.customers.find((c) => c.id === input.customerId);
  if (!customer) return fail("Elegí un cliente.");
  const product = data.products.find((p) => p.id === input.productId);
  if (!product || !product.active) return fail("Ese producto no está disponible.");
  if (product.stock < 1) return fail(`No queda stock de ${product.name}.`);
  if (input.customPlan && ctx.actor.role !== "owner") {
    return fail("Solo el dueño puede armar un plan a medida.");
  }
  const catalogPlan = input.planId
    ? data.plans.find((p) => p.id === input.planId && p.productId === product.id)
    : undefined;
  const plan = input.customPlan ?? catalogPlan;
  if (!plan) return fail("Elegí un plan de cuotas.");

  const sellerId = ctx.actor.role === "seller" ? ctx.actor.id : input.sellerId;
  const today = dayKey(ctx.now);
  const { code, counter } = nextOperationCode(data);
  const operationId = ctx.newId();
  const schedule = buildInstallmentSchedule({
    operationId,
    totalCents: plan.totalCents,
    downPaymentCents: plan.downPaymentCents,
    installmentsCount: plan.installmentsCount,
    frequency: plan.frequency,
    startDate: today,
    dueDates: input.customPlan?.dueDates,
    newId: ctx.newId,
  });
  if (!schedule.ok) return schedule;
  const firstInstallment = schedule.installments.find((i) => i.number === 1);
  const commissionCents = agreedCommission(ctx, sellerId, input.commissionCents, firstInstallment?.amountCents ?? 0);
  const itemIdentifier = input.itemIdentifier?.trim() || product.identifier;

  const operation: Operation = {
    id: operationId,
    code,
    type: "sale",
    status: "active",
    customerId: customer.id,
    sellerId,
    currency: product.currency,
    productId: product.id,
    planId: catalogPlan && !input.customPlan ? catalogPlan.id : null,
    itemName: product.name,
    itemIdentifierLabel: itemIdentifier ? (product.identifierLabel ?? "Dato") : null,
    itemIdentifier,
    itemCostCents: product.costCents,
    principalCents: 0,
    downPaymentCents: plan.downPaymentCents,
    totalCents: plan.totalCents,
    installmentsCount: plan.installmentsCount,
    frequency: plan.frequency,
    commissionCents,
    createdById: ctx.actor.id,
    createdAt: ctx.now.toISOString(),
    approvedById: ctx.actor.id,
    approvedAt: ctx.now.toISOString(),
    rejectedReason: null,
    completedAt: null,
    notes: input.notes?.trim() || null,
  };

  const stockAfter = product.stock - 1;
  let next: DemoData = {
    ...data,
    counters: { ...data.counters, operation: counter },
    operations: [...data.operations, operation],
    installments: [...data.installments, ...schedule.installments],
    products: data.products.map((p) => (p.id === product.id ? { ...p, stock: stockAfter } : p)),
    stockMovements: [
      ...data.stockMovements,
      {
        id: ctx.newId(),
        productId: product.id,
        delta: -1,
        stockAfter,
        reason: "venta",
        note: `Venta ${code} a ${customer.firstName} ${customer.lastName}`,
        operationId,
        actorId: ctx.actor.id,
        createdAt: ctx.now.toISOString(),
      },
    ],
  };
  next = createCommission(next, operation, ctx);

  let downPayment: PaymentOutcome | null = null;
  let commissionChanges: CommissionChange[] = [];
  if (plan.downPaymentCents > 0) {
    const paid = registerPayment(
      next,
      {
        operationId,
        amountCents: plan.downPaymentCents,
        lateFeeCents: 0,
        lateFeeSuggestedCents: 0,
        method: input.downPaymentMethod,
        reference: null,
        note: "Entrega inicial",
      },
      ctx,
    );
    if (!paid.ok) return paid;
    next = paid.data;
    downPayment = paid.outcome;
    commissionChanges = paid.commissionChanges;
  }

  return { ok: true, operation, downPayment, commissionChanges, data: touch(next) };
}

export interface LoanInput {
  customerId: string;
  currency: Currency;
  principalCents: number;
  totalCents: number;
  installmentsCount: number;
  frequency: Frequency;
  sellerId: string | null;
  commissionCents?: number | null;
  notes?: string | null;
}

export function createLoan(
  data: DemoData,
  input: LoanInput,
  ctx: CommandContext,
): CommandResult<{ operation: Operation }> {
  const customer = data.customers.find((c) => c.id === input.customerId);
  if (!customer) return fail("Elegí un cliente.");
  if (input.principalCents <= 0) return fail("Poné cuánta plata se le entrega.");
  if (input.totalCents < input.principalCents) {
    return fail("El total a devolver no puede ser menor a lo que se entrega.");
  }
  const sellerId = ctx.actor.role === "seller" ? ctx.actor.id : input.sellerId;
  const today = dayKey(ctx.now);
  const { code, counter } = nextOperationCode(data);
  const operationId = ctx.newId();
  const schedule = buildInstallmentSchedule({
    operationId,
    totalCents: input.totalCents,
    downPaymentCents: 0,
    installmentsCount: input.installmentsCount,
    frequency: input.frequency,
    startDate: today,
    newId: ctx.newId,
  });
  if (!schedule.ok) return schedule;
  const firstInstallment = schedule.installments.find((i) => i.number === 1);
  const isOwner = ctx.actor.role === "owner";

  const operation: Operation = {
    id: operationId,
    code,
    type: "loan",
    status: isOwner ? "active" : "pending_approval",
    customerId: customer.id,
    sellerId,
    currency: input.currency,
    productId: null,
    planId: null,
    itemName: `Préstamo de ${formatMoney(input.principalCents, input.currency)}`,
    itemIdentifierLabel: null,
    itemIdentifier: null,
    itemCostCents: null,
    principalCents: input.principalCents,
    downPaymentCents: 0,
    totalCents: input.totalCents,
    installmentsCount: input.installmentsCount,
    frequency: input.frequency,
    commissionCents: agreedCommission(ctx, sellerId, input.commissionCents, firstInstallment?.amountCents ?? 0),
    createdById: ctx.actor.id,
    createdAt: ctx.now.toISOString(),
    approvedById: isOwner ? ctx.actor.id : null,
    approvedAt: isOwner ? ctx.now.toISOString() : null,
    rejectedReason: null,
    completedAt: null,
    notes: input.notes?.trim() || null,
  };

  let next: DemoData = {
    ...data,
    counters: { ...data.counters, operation: counter },
    operations: [...data.operations, operation],
    installments: [...data.installments, ...schedule.installments],
  };
  if (isOwner) next = createCommission(next, operation, ctx);
  return { ok: true, operation, commissionChanges: [], data: touch(next) };
}

/** Aprueba un préstamo: las cuotas empiezan a correr desde hoy (día en que se entrega la plata). */
export function approveLoan(
  data: DemoData,
  input: { operationId: string; commissionCents?: number | null },
  ctx: CommandContext,
): CommandResult<{ operation: Operation }> {
  if (ctx.actor.role !== "owner") return fail("Solo el dueño aprueba préstamos.");
  const current = data.operations.find((o) => o.id === input.operationId);
  if (!current || current.status !== "pending_approval") return fail("Ese préstamo ya no está pendiente.");
  const schedule = buildInstallmentSchedule({
    operationId: current.id,
    totalCents: current.totalCents,
    downPaymentCents: 0,
    installmentsCount: current.installmentsCount,
    frequency: current.frequency,
    startDate: dayKey(ctx.now),
    newId: ctx.newId,
  });
  if (!schedule.ok) return schedule;
  const operation: Operation = {
    ...current,
    status: "active",
    commissionCents:
      current.sellerId && input.commissionCents !== null && input.commissionCents !== undefined
        ? Math.max(0, input.commissionCents)
        : current.commissionCents,
    approvedById: ctx.actor.id,
    approvedAt: ctx.now.toISOString(),
  };
  let next: DemoData = {
    ...data,
    operations: data.operations.map((o) => (o.id === operation.id ? operation : o)),
    installments: [
      ...data.installments.filter((i) => i.operationId !== operation.id),
      ...schedule.installments,
    ],
  };
  next = createCommission(next, operation, ctx);
  return { ok: true, operation, commissionChanges: [], data: touch(next) };
}

export function rejectLoan(
  data: DemoData,
  input: { operationId: string; reason: string },
  ctx: CommandContext,
): CommandResult<{ operation: Operation }> {
  if (ctx.actor.role !== "owner") return fail("Solo el dueño rechaza préstamos.");
  const current = data.operations.find((o) => o.id === input.operationId);
  if (!current || current.status !== "pending_approval") return fail("Ese préstamo ya no está pendiente.");
  const operation: Operation = {
    ...current,
    status: "rejected",
    rejectedReason: input.reason.trim() || "Sin motivo",
  };
  return {
    ok: true,
    operation,
    commissionChanges: [],
    data: touch({ ...data, operations: data.operations.map((o) => (o.id === operation.id ? operation : o)) }),
  };
}

// ---------------------------------------------------------------------------
// Cobros
// ---------------------------------------------------------------------------

export interface PaymentInput {
  operationId: string;
  amountCents: number;
  /** Recargo que efectivamente se cobra (0 = perdonado o sin atraso). */
  lateFeeCents: number;
  /** Recargo que sugería la regla. Si no llega, se asume igual a lo cobrado. */
  lateFeeSuggestedCents?: number;
  method: PaymentMethod;
  reference: string | null;
  note: string | null;
}

export interface PaymentOutcome {
  payment: Payment;
  allocations: AllocationDraft[];
  description: string;
  outstandingAfterCents: number;
  completed: boolean;
  certificate: DebtFreeCertificate | null;
}

function issueCertificate(data: DemoData, operation: Operation, ctx: CommandContext): DebtFreeCertificate {
  const prefix = data.brand.certificatePrefix.trim().toUpperCase() || "CERT";
  let code = generateCertificateCode(ctx.random, prefix);
  while (data.certificates.some((c) => c.code === code)) code = generateCertificateCode(ctx.random, prefix);
  return {
    id: ctx.newId(),
    code,
    operationId: operation.id,
    customerId: operation.customerId,
    issuedAt: ctx.now.toISOString(),
    status: "valid",
    revokedAt: null,
    revokeReason: null,
  };
}

export function registerPayment(
  data: DemoData,
  input: PaymentInput,
  ctx: CommandContext,
): CommandResult<{ outcome: PaymentOutcome }> {
  const operation = data.operations.find((o) => o.id === input.operationId);
  if (!operation) return fail("No encontramos ese crédito.");
  if (operation.status !== "active") {
    return fail(
      operation.status === "pending_approval"
        ? "Este préstamo todavía no fue aprobado por el dueño."
        : "Este crédito no tiene cuotas para cobrar.",
    );
  }
  if (!Number.isSafeInteger(input.lateFeeCents) || input.lateFeeCents < 0) {
    return fail("El recargo no puede ser negativo.");
  }
  const lateFeeSuggestedCents = Math.max(input.lateFeeSuggestedCents ?? input.lateFeeCents, input.lateFeeCents);
  const installments = data.installments.filter((i) => i.operationId === operation.id);
  const allocation = allocatePaymentFIFO(installments, input.amountCents);
  if (!allocation.ok) return allocation;

  const isOwner = ctx.actor.role === "owner";
  const reconciliationStatus: Payment["reconciliationStatus"] = isOwner
    ? "reconciled"
    : input.method === "transfer_owner"
      ? "pending_owner_verification"
      : "unreconciled";
  const receiptCounter = data.counters.receipt + 1;
  const payment: Payment = {
    id: ctx.newId(),
    receiptNumber: formatSequence("REC", receiptCounter),
    operationId: operation.id,
    customerId: operation.customerId,
    currency: operation.currency,
    amountCents: input.amountCents,
    lateFeeCents: input.lateFeeCents,
    lateFeeSuggestedCents,
    outstandingAfterCents: allocation.outstandingAfterCents,
    method: input.method,
    reference: input.reference?.trim() || null,
    note: input.note?.trim() || null,
    collectedById: ctx.actor.id,
    collectedByRole: ctx.actor.role,
    reconciliationStatus,
    handoverId: null,
    reconciledAt: isOwner ? ctx.now.toISOString() : null,
    status: "valid",
    voidReason: null,
    voidedAt: null,
    voidedById: null,
    createdAt: ctx.now.toISOString(),
  };
  const allocationRows: PaymentAllocation[] = allocation.allocations.map((a) => ({
    id: ctx.newId(),
    paymentId: payment.id,
    installmentId: a.installmentId,
    installmentNumber: a.installmentNumber,
    amountCents: a.amountCents,
    settled: a.settles,
  }));
  const appliedById = new Map(allocation.allocations.map((a) => [a.installmentId, a.amountCents]));
  const updatedInstallments = data.installments.map((i) =>
    appliedById.has(i.id) ? { ...i, paidCents: i.paidCents + (appliedById.get(i.id) ?? 0) } : i,
  );

  const completed = allocation.outstandingAfterCents === 0;
  let updatedOperation = operation;
  let certificate: DebtFreeCertificate | null = null;
  let next: DemoData = {
    ...data,
    counters: { ...data.counters, receipt: receiptCounter },
    payments: [...data.payments, payment],
    allocations: [...data.allocations, ...allocationRows],
    installments: updatedInstallments,
  };
  if (completed) {
    updatedOperation = { ...operation, status: "completed", completedAt: ctx.now.toISOString() };
    certificate = issueCertificate(next, updatedOperation, ctx);
    next = {
      ...next,
      operations: next.operations.map((o) => (o.id === operation.id ? updatedOperation : o)),
      certificates: [...next.certificates, certificate],
    };
  }

  const reevaluated = reevaluateCommissions(next, ctx.now, [operation.id]);
  const today = dayKey(ctx.now);
  return {
    ok: true,
    outcome: {
      payment,
      allocations: allocation.allocations,
      description: describeAllocation(allocation.allocations, operation.currency, today),
      outstandingAfterCents: allocation.outstandingAfterCents,
      completed,
      certificate,
    },
    commissionChanges: reevaluated.changes,
    data: touch(reevaluated.data),
  };
}

/** Anulación auditable: el pago queda `voided`, se revierte lo imputado y se re-evalúa todo. */
export function voidPayment(
  data: DemoData,
  input: { paymentId: string; reason: string },
  ctx: CommandContext,
): CommandResult<{ payment: Payment; reopened: boolean }> {
  if (ctx.actor.role !== "owner") return fail("Solo el dueño puede anular pagos.");
  if (!input.reason.trim()) return fail("Escribí el motivo de la anulación.");
  const current = data.payments.find((p) => p.id === input.paymentId);
  if (!current) return fail("No encontramos ese pago.");
  if (current.status === "voided") return fail("Ese pago ya estaba anulado.");

  const payment: Payment = {
    ...current,
    status: "voided",
    voidReason: input.reason.trim(),
    voidedAt: ctx.now.toISOString(),
    voidedById: ctx.actor.id,
  };
  const reverted = new Map<string, number>();
  for (const allocation of data.allocations) {
    if (allocation.paymentId !== payment.id) continue;
    reverted.set(allocation.installmentId, (reverted.get(allocation.installmentId) ?? 0) + allocation.amountCents);
  }
  const installments = data.installments.map((i) =>
    reverted.has(i.id) ? { ...i, paidCents: Math.max(0, i.paidCents - (reverted.get(i.id) ?? 0)) } : i,
  );

  const operation = data.operations.find((o) => o.id === payment.operationId);
  const reopened = operation?.status === "completed";
  let next: DemoData = {
    ...data,
    payments: data.payments.map((p) => (p.id === payment.id ? payment : p)),
    installments,
  };
  if (operation && reopened) {
    next = {
      ...next,
      operations: next.operations.map((o) =>
        o.id === operation.id ? { ...o, status: "active", completedAt: null } : o,
      ),
      certificates: next.certificates.map((c) =>
        c.operationId === operation.id && c.status === "valid"
          ? {
              ...c,
              status: "revoked",
              revokedAt: ctx.now.toISOString(),
              revokeReason: `Se anuló el pago ${payment.receiptNumber}: ${payment.voidReason}`,
            }
          : c,
      ),
    };
  }
  const reevaluated = reevaluateCommissions(next, ctx.now, [payment.operationId]);
  return { ok: true, payment, reopened, commissionChanges: reevaluated.changes, data: touch(reevaluated.data) };
}

// ---------------------------------------------------------------------------
// Caja
// ---------------------------------------------------------------------------

/** El dueño recibe la plata en mano de un cobrador: rendición inmutable + validación de comisiones. */
export function handoverCash(
  data: DemoData,
  input: { collectorId: string },
  ctx: CommandContext,
): CommandResult<{ handover: CashHandover }> {
  if (ctx.actor.role !== "owner") return fail("Solo el dueño recibe rendiciones.");
  const pending = data.payments.filter(
    (p) => p.status === "valid" && p.reconciliationStatus === "unreconciled" && p.collectedById === input.collectorId,
  );
  if (pending.length === 0) return fail("Este cobrador no tiene plata sin rendir.");

  const counter = data.counters.handover + 1;
  const totals: CashHandover["totals"] = {
    ARS: { cashCents: 0, transferCents: 0 },
    USD: { cashCents: 0, transferCents: 0 },
  };
  for (const payment of pending) {
    const total = payment.amountCents + payment.lateFeeCents;
    if (payment.method === "cash") totals[payment.currency].cashCents += total;
    else totals[payment.currency].transferCents += total;
  }
  const handover: CashHandover = {
    id: ctx.newId(),
    code: formatSequence("REND", counter),
    collectorId: input.collectorId,
    receivedById: ctx.actor.id,
    createdAt: ctx.now.toISOString(),
    totals,
    paymentIds: pending.map((p) => p.id),
  };
  const ids = new Set(handover.paymentIds);
  const next: DemoData = {
    ...data,
    counters: { ...data.counters, handover: counter },
    handovers: [...data.handovers, handover],
    payments: data.payments.map((p) =>
      ids.has(p.id)
        ? { ...p, reconciliationStatus: "reconciled", handoverId: handover.id, reconciledAt: ctx.now.toISOString() }
        : p,
    ),
  };
  const operationIds = [...new Set(pending.map((p) => p.operationId))];
  const reevaluated = reevaluateCommissions(next, ctx.now, operationIds);
  return { ok: true, handover, commissionChanges: reevaluated.changes, data: touch(reevaluated.data) };
}

export function confirmOwnerTransfer(
  data: DemoData,
  input: { paymentId: string },
  ctx: CommandContext,
): CommandResult<{ payment: Payment }> {
  if (ctx.actor.role !== "owner") return fail("Solo el dueño confirma transferencias.");
  const current = data.payments.find((p) => p.id === input.paymentId);
  if (!current || current.status !== "valid" || current.reconciliationStatus !== "pending_owner_verification") {
    return fail("Esa transferencia ya no está pendiente.");
  }
  const payment: Payment = { ...current, reconciliationStatus: "reconciled", reconciledAt: ctx.now.toISOString() };
  const next = { ...data, payments: data.payments.map((p) => (p.id === payment.id ? payment : p)) };
  const reevaluated = reevaluateCommissions(next, ctx.now, [payment.operationId]);
  return { ok: true, payment, commissionChanges: reevaluated.changes, data: touch(reevaluated.data) };
}

export function payCommission(
  data: DemoData,
  input: { commissionId: string },
  ctx: CommandContext,
): CommandResult<{ commission: Commission }> {
  if (ctx.actor.role !== "owner") return fail("Solo el dueño paga comisiones.");
  const current = data.commissions.find((c) => c.id === input.commissionId);
  if (!current) return fail("No encontramos esa comisión.");
  if (current.status !== "eligible") return fail("La comisión todavía no está lista para pagar.");
  const commission: Commission = { ...current, status: "paid", paidAt: ctx.now.toISOString() };
  return {
    ok: true,
    commission,
    commissionChanges: [
      {
        commissionId: commission.id,
        sellerId: commission.sellerId,
        operationId: commission.operationId,
        from: "eligible",
        to: "paid",
        amountCents: commission.amountCents,
        currency: commission.currency,
      },
    ],
    data: touch({ ...data, commissions: data.commissions.map((c) => (c.id === commission.id ? commission : c)) }),
  };
}

export function overrideCommission(
  data: DemoData,
  input: { commissionId: string; reason: string },
  ctx: CommandContext,
): CommandResult<{ commission: Commission }> {
  if (ctx.actor.role !== "owner") return fail("Solo el dueño puede liberar comisiones antes.");
  if (!input.reason.trim()) return fail("Escribí el motivo para liberarla antes.");
  const current = data.commissions.find((c) => c.id === input.commissionId);
  if (!current) return fail("No encontramos esa comisión.");
  if (current.status !== "pending") return fail("La comisión ya estaba lista para pagar.");
  const commission: Commission = {
    ...current,
    status: "eligible",
    eligibleAt: ctx.now.toISOString(),
    overrideReason: input.reason.trim(),
    overriddenById: ctx.actor.id,
  };
  return {
    ok: true,
    commission,
    commissionChanges: [
      {
        commissionId: commission.id,
        sellerId: commission.sellerId,
        operationId: commission.operationId,
        from: "pending",
        to: "eligible",
        amountCents: commission.amountCents,
        currency: commission.currency,
      },
    ],
    data: touch({ ...data, commissions: data.commissions.map((c) => (c.id === commission.id ? commission : c)) }),
  };
}

/** El dueño corrige el monto de una comisión todavía no liquidada. */
export function updateCommissionAmount(
  data: DemoData,
  input: { commissionId: string; amountCents: number },
  ctx: CommandContext,
): CommandResult<{ commission: Commission }> {
  if (ctx.actor.role !== "owner") return fail("Solo el dueño cambia el monto de una comisión.");
  if (!Number.isSafeInteger(input.amountCents) || input.amountCents <= 0) {
    return fail("La comisión tiene que ser mayor a cero.");
  }
  const current = data.commissions.find((c) => c.id === input.commissionId);
  if (!current) return fail("No encontramos esa comisión.");
  if (current.status === "paid") return fail("Esa comisión ya se pagó: no se puede cambiar.");
  const commission: Commission = { ...current, amountCents: input.amountCents };
  return {
    ok: true,
    commission,
    commissionChanges: [],
    data: touch({
      ...data,
      commissions: data.commissions.map((c) => (c.id === commission.id ? commission : c)),
      operations: data.operations.map((o) =>
        o.id === commission.operationId ? { ...o, commissionCents: input.amountCents } : o,
      ),
    }),
  };
}

export function updateBrandSettings(
  data: DemoData,
  input: Partial<BrandSettings>,
  ctx: CommandContext,
): CommandResult<{ brand: BrandSettings }> {
  if (ctx.actor.role !== "owner") return fail("Solo el dueño cambia la configuración.");
  const brand: BrandSettings = { ...data.brand, ...input };
  if (!brand.brandName.trim()) return fail("El nombre del negocio no puede quedar vacío.");
  if (!brand.transferAlias.trim()) return fail("Poné el alias para transferencias.");
  return { ok: true, brand, commissionChanges: [], data: touch({ ...data, brand }) };
}

/** Lo que falta pagar de una operación (para validar en la UI). */
export function outstandingOf(data: DemoData, operationId: string): number {
  return data.installments
    .filter((i) => i.operationId === operationId)
    .reduce((sum, i) => sum + remainingCents(i), 0);
}

export function operationSummary(data: DemoData, operationId: string, today: string) {
  return summarizeOperation(
    data.installments.filter((i: Installment) => i.operationId === operationId),
    today,
  );
}
