import type {
  BrandSettings,
  CashHandover,
  Commission,
  Customer,
  DayKey,
  DebtFreeCertificate,
  Installment,
  Operation,
  Payment,
  PaymentAllocation,
  Product,
  ProductPlan,
  StockMovement,
  TeamMember,
} from "@/types/domain";

/**
 * Todo el estado de negocio de la demo. Cada colección es una tabla del modelo relacional.
 * Subir `DEMO_DATA_VERSION` cuando cambie la forma de los datos: los celulares que tengan
 * una versión vieja guardada vuelven solos a los datos de ejemplo.
 */
export const DEMO_DATA_VERSION = 4;

export interface DemoData {
  /** Día en que se generaron los datos de ejemplo. */
  seededAt: DayKey;
  /** Alguien hizo algo en la demo (si no, los datos se regeneran con la fecha de hoy). */
  dirty: boolean;
  brand: BrandSettings;
  team: TeamMember[];
  customers: Customer[];
  products: Product[];
  plans: ProductPlan[];
  stockMovements: StockMovement[];
  operations: Operation[];
  installments: Installment[];
  payments: Payment[];
  allocations: PaymentAllocation[];
  handovers: CashHandover[];
  commissions: Commission[];
  certificates: DebtFreeCertificate[];
  counters: { receipt: number; handover: number; operation: number };
}

export interface Actor {
  id: string;
  role: "owner" | "seller";
}

/** Contexto de cada comando: reloj, ids y azar inyectados (testeable y determinista). */
export interface CommandContext {
  now: Date;
  actor: Actor;
  newId: () => string;
  random: () => number;
}
