/**
 * Cómo se nombra cada estado en pantalla y con qué tono.
 * El tono es el significado de la plata: success = cobrado y rendido, warning = en tránsito,
 * danger = vencido o anulado, neutral = sin novedad.
 */
import type {
  CommissionStatus,
  Frequency,
  InstallmentStatus,
  OperationStatus,
  PaymentMethod,
  ProductCategory,
  ReconciliationStatus,
} from "@/types/domain";

export type Tone = "success" | "warning" | "danger" | "neutral";

export interface StatusLabel {
  label: string;
  tone: Tone;
}

export const INSTALLMENT_STATUS: Record<InstallmentStatus, StatusLabel> = {
  paid: { label: "Pagada", tone: "success" },
  overdue: { label: "Vencida", tone: "danger" },
  partial: { label: "Pago parcial", tone: "warning" },
  pending: { label: "Pendiente", tone: "neutral" },
};

export const OPERATION_STATUS: Record<OperationStatus, StatusLabel> = {
  pending_approval: { label: "Esperando aprobación", tone: "warning" },
  active: { label: "En curso", tone: "neutral" },
  completed: { label: "Terminada de pagar", tone: "success" },
  rejected: { label: "Rechazada", tone: "danger" },
  cancelled: { label: "Cancelada", tone: "neutral" },
};

export const RECONCILIATION_STATUS: Record<ReconciliationStatus, StatusLabel> = {
  unreconciled: { label: "En mano, sin rendir", tone: "warning" },
  pending_owner_verification: { label: "Transferencia por confirmar", tone: "warning" },
  reconciled: { label: "Rendido", tone: "success" },
};

export const COMMISSION_STATUS: Record<CommissionStatus, StatusLabel> = {
  pending: { label: "Pendiente", tone: "warning" },
  eligible: { label: "Habilitada", tone: "success" },
  paid: { label: "Liquidada", tone: "neutral" },
};

export const METHOD_LABEL: Record<PaymentMethod, string> = {
  cash: "Efectivo",
  transfer_collector: "Transferencia al cobrador",
  transfer_owner: "Transferencia directa al dueño",
};

export const METHOD_SHORT: Record<PaymentMethod, string> = {
  cash: "Efectivo",
  transfer_collector: "Transf. al cobrador",
  transfer_owner: "Transf. al dueño",
};

export const CATEGORY_LABEL: Record<ProductCategory, string> = {
  vehiculo: "Vehículo",
  celular: "Celular",
  electrodomestico: "Electrodoméstico",
  otro: "Otro",
};

export const IDENTIFIER_LABELS = ["IMEI", "Patente", "Nº de serie", "Nº de chasis"] as const;

export const FREQUENCY_OPTIONS: { value: Frequency; label: string }[] = [
  { value: "weekly", label: "Semanal" },
  { value: "biweekly", label: "Quincenal" },
  { value: "monthly", label: "Mensual" },
];
