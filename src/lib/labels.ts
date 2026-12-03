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
  partial: { label: "Pagó una parte", tone: "warning" },
  pending: { label: "Pendiente", tone: "neutral" },
};

export const OPERATION_STATUS: Record<OperationStatus, StatusLabel> = {
  pending_approval: { label: "Falta aprobar", tone: "warning" },
  active: { label: "Activa", tone: "neutral" },
  completed: { label: "Terminada de pagar", tone: "success" },
  rejected: { label: "Rechazada", tone: "danger" },
  cancelled: { label: "Anulada", tone: "neutral" },
};

export const RECONCILIATION_STATUS: Record<ReconciliationStatus, StatusLabel> = {
  unreconciled: { label: "Sin rendir", tone: "warning" },
  pending_owner_verification: { label: "Falta confirmar que entró", tone: "warning" },
  reconciled: { label: "Rendido", tone: "success" },
};

export const COMMISSION_STATUS: Record<CommissionStatus, StatusLabel> = {
  pending: { label: "Pendiente", tone: "warning" },
  eligible: { label: "Lista para pagar", tone: "success" },
  paid: { label: "Pagada", tone: "neutral" },
};

export const METHOD_LABEL: Record<PaymentMethod, string> = {
  cash: "Efectivo",
  transfer_collector: "Transferencia al cobrador",
  transfer_owner: "Transferencia a la cuenta del negocio",
};

export const METHOD_SHORT: Record<PaymentMethod, string> = {
  cash: "Efectivo",
  transfer_collector: "Transf. al cobrador",
  transfer_owner: "Transf. al negocio",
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
