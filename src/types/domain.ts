/**
 * Modelo de dominio de NAPO CRÉDITOS.
 *
 * Cada tipo es espejo de una tabla del modelo relacional que va a vivir en
 * Supabase + Drizzle. Reglas comunes:
 * - Plata SIEMPRE en centavos enteros (`*Cents`), con su moneda al lado. ARS y USD nunca se suman.
 * - Fechas-hora en ISO 8601 (UTC). Fechas de calendario (vencimientos) en `YYYY-MM-DD`
 *   interpretadas en hora de Buenos Aires.
 * - Nada se borra: pagos anulados, certificados revocados y rendiciones quedan auditables.
 */

export type Currency = "ARS" | "USD";

/** ISO 8601 con hora, en UTC. */
export type IsoDateTime = string;
/** `YYYY-MM-DD`, día calendario de Buenos Aires. */
export type DayKey = string;

export type ProductCategory = "vehiculo" | "celular" | "electrodomestico" | "otro";

export type Frequency = "weekly" | "biweekly" | "monthly";

export type Role = "owner" | "seller" | "customer";

export interface Product {
  id: string;
  name: string;
  category: ProductCategory;
  currency: Currency;
  /** "IMEI", "Patente", "Nº de serie"… */
  identifierLabel: string | null;
  identifier: string | null;
  /** Costo de compra. Solo lo ve el Dueño. */
  costCents: number;
  stock: number;
  active: boolean;
  /** Foto achicada (data URL). En producción: ruta en Storage. */
  imageDataUrl: string | null;
  description: string | null;
  createdAt: IsoDateTime;
}

/** Lo que ve un vendedor del catálogo: el mismo producto SIN el costo de compra. */
export type SellerProduct = Omit<Product, "costCents">;

export interface ProductPlan {
  id: string;
  productId: string;
  /** Entrega inicial (0 si no hay). */
  downPaymentCents: number;
  installmentsCount: number;
  /** Precio final financiado: entrega + todas las cuotas. */
  totalCents: number;
  frequency: Frequency;
}

export type StockMovementReason = "alta" | "ajuste" | "venta" | "devolucion";

export interface StockMovement {
  id: string;
  productId: string;
  delta: number;
  stockAfter: number;
  reason: StockMovementReason;
  note: string | null;
  operationId: string | null;
  actorId: string;
  createdAt: IsoDateTime;
}

export interface TeamMember {
  id: string;
  role: "owner" | "seller";
  firstName: string;
  lastName: string;
  email: string;
  /** Solo demo: en producción lo maneja Supabase Auth. */
  demoPassword: string;
  phone: string;
  active: boolean;
}

export interface Customer {
  id: string;
  firstName: string;
  lastName: string;
  /** Solo dígitos. */
  dni: string;
  /** Formato wa.me: 549 + área + número. */
  phone: string;
  address: string | null;
  /** PIN de 6 dígitos para entrar al portal. En producción: hasheado. */
  pin: string;
  notes: string | null;
  createdById: string;
  createdAt: IsoDateTime;
}

export type OperationType = "sale" | "loan";

export type OperationStatus =
  | "pending_approval"
  | "active"
  | "completed"
  | "cancelled"
  | "rejected";

export interface Operation {
  id: string;
  /** "OP-0012" */
  code: string;
  type: OperationType;
  status: OperationStatus;
  customerId: string;
  sellerId: string | null;
  currency: Currency;
  /** Venta: producto vendido. Préstamo: null. */
  productId: string | null;
  planId: string | null;
  /** Foto del bien al momento de la operación (el catálogo puede cambiar después). */
  itemName: string;
  itemIdentifierLabel: string | null;
  itemIdentifier: string | null;
  /** Venta: costo de compra al momento de vender (la ganancia no cambia si después se edita el catálogo). Préstamo: null. */
  itemCostCents: number | null;
  /** Préstamo: efectivo entregado al cliente. Venta: 0. */
  principalCents: number;
  downPaymentCents: number;
  /** Total que paga el cliente (entrega + cuotas). */
  totalCents: number;
  installmentsCount: number;
  frequency: Frequency;
  /** Comisión acordada para el vendedor (por defecto, la Cuota 1). Null si no hay vendedor. */
  commissionCents: number | null;
  createdById: string;
  createdAt: IsoDateTime;
  approvedById: string | null;
  approvedAt: IsoDateTime | null;
  rejectedReason: string | null;
  completedAt: IsoDateTime | null;
  notes: string | null;
}

export interface Installment {
  id: string;
  operationId: string;
  /** 0 = entrega inicial. 1..N = cuotas. */
  number: number;
  dueDate: DayKey;
  amountCents: number;
  /** Suma de imputaciones válidas. Se recalcula al anular. */
  paidCents: number;
}

export type InstallmentStatus = "paid" | "overdue" | "partial" | "pending";

export type PaymentMethod = "cash" | "transfer_collector" | "transfer_owner";

export type ReconciliationStatus = "unreconciled" | "pending_owner_verification" | "reconciled";

export interface Payment {
  id: string;
  /** "REC-000142" */
  receiptNumber: string;
  operationId: string;
  customerId: string;
  currency: Currency;
  /** Lo imputado a cuotas. */
  amountCents: number;
  /** Recargo por atraso cobrado aparte (no imputa a cuotas). */
  lateFeeCents: number;
  /** Recargo que sugería la regla al cobrar. Si es mayor a `lateFeeCents`, la diferencia se perdonó. */
  lateFeeSuggestedCents: number;
  /** Saldo de la operación justo después de este pago (foto para el recibo). */
  outstandingAfterCents: number;
  method: PaymentMethod;
  reference: string | null;
  note: string | null;
  collectedById: string;
  collectedByRole: "owner" | "seller";
  reconciliationStatus: ReconciliationStatus;
  handoverId: string | null;
  reconciledAt: IsoDateTime | null;
  status: "valid" | "voided";
  voidReason: string | null;
  voidedAt: IsoDateTime | null;
  voidedById: string | null;
  createdAt: IsoDateTime;
}

export interface PaymentAllocation {
  id: string;
  paymentId: string;
  installmentId: string;
  installmentNumber: number;
  amountCents: number;
  /** Este pago dejó la cuota en cero (foto para el recibo). */
  settled: boolean;
}

export interface CurrencyBreakdown {
  cashCents: number;
  transferCents: number;
}

export interface CashHandover {
  id: string;
  /** "REND-000012" */
  code: string;
  collectorId: string;
  receivedById: string;
  createdAt: IsoDateTime;
  totals: Record<Currency, CurrencyBreakdown>;
  paymentIds: string[];
}

export type CommissionStatus = "pending" | "eligible" | "paid";

export interface Commission {
  id: string;
  operationId: string;
  sellerId: string;
  currency: Currency;
  amountCents: number;
  status: CommissionStatus;
  eligibleAt: IsoDateTime | null;
  paidAt: IsoDateTime | null;
  /** Habilitación manual por excepción. */
  overrideReason: string | null;
  overriddenById: string | null;
  createdAt: IsoDateTime;
}

export interface DebtFreeCertificate {
  id: string;
  /** "NAPO-8K4M-29PQ" */
  code: string;
  operationId: string;
  customerId: string;
  issuedAt: IsoDateTime;
  status: "valid" | "revoked";
  revokedAt: IsoDateTime | null;
  revokeReason: string | null;
}

export type LateFeeMode = "percent" | "fixed";
/** "once": una sola vez por cuota vencida. "week": se repite por cada semana o fracción de atraso. */
export type LateFeePer = "once" | "week";

export interface LateFeeSettings {
  enabled: boolean;
  mode: LateFeeMode;
  per: LateFeePer;
  /** Puntos básicos: 500 = 5%. */
  percentBps: number;
  /** Monto fijo por moneda. */
  fixedCents: Record<Currency, number>;
}

export interface BrandSettings {
  brandName: string;
  tagline: string;
  slogan: string;
  /** Formato wa.me: 549 + área + número. */
  whatsapp: string;
  transferAlias: string;
  transferHolder: string;
  location: string;
  /** Prefijo de los certificados: "NAPO" → NAPO-8K4M-29PQ. */
  certificatePrefix: string;
  lateFee: LateFeeSettings;
  /** Solo demo: si tiene valor, todos los WhatsApp salen a este número. */
  demoWhatsappOverride: string;
}

export interface Session {
  role: Role;
  /** TeamMember.id o Customer.id */
  userId: string;
}
