import type * as React from "react";
import { cn } from "@/lib/utils";
import type { CommissionStatus, InstallmentStatus, OperationStatus } from "@/types/domain";

type Tone = "success" | "warning" | "danger" | "neutral" | "ink";

const TONE_CLASS: Record<Tone, string> = {
  success: "bg-success-tint text-success-text",
  warning: "bg-warning-tint text-warning-text",
  danger: "bg-danger-tint text-danger-text",
  neutral: "bg-field text-fg-muted",
  ink: "bg-ink text-on-ink",
};

const DOT_CLASS: Record<Tone, string> = {
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
  neutral: "bg-fg-faint",
  ink: "bg-on-ink",
};

export function Pill({
  tone = "neutral",
  children,
  className,
  dot = true,
}: {
  tone?: Tone;
  children: React.ReactNode;
  className?: string;
  dot?: boolean;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[13px] font-medium whitespace-nowrap",
        TONE_CLASS[tone],
        className,
      )}
    >
      {dot ? <span aria-hidden className={cn("size-1.5 rounded-full", DOT_CLASS[tone])} /> : null}
      {children}
    </span>
  );
}

export const INSTALLMENT_STATUS: Record<InstallmentStatus, { label: string; tone: Tone }> = {
  paid: { label: "Pagada", tone: "success" },
  overdue: { label: "Vencida", tone: "danger" },
  partial: { label: "Parcial", tone: "warning" },
  pending: { label: "Pendiente", tone: "neutral" },
};

export const OPERATION_STATUS: Record<OperationStatus, { label: string; tone: Tone }> = {
  active: { label: "Activa", tone: "neutral" },
  pending_approval: { label: "Pendiente aprobación", tone: "warning" },
  completed: { label: "Saldada", tone: "success" },
  cancelled: { label: "Cancelada", tone: "danger" },
  rejected: { label: "Rechazada", tone: "danger" },
};

export const COMMISSION_STATUS: Record<CommissionStatus, { label: string; tone: Tone }> = {
  pending: { label: "Pendiente", tone: "neutral" },
  eligible: { label: "Habilitada", tone: "warning" },
  paid: { label: "Liquidada", tone: "success" },
};

export function InstallmentStatusPill({ status }: { status: InstallmentStatus }) {
  const meta = INSTALLMENT_STATUS[status];
  return <Pill tone={meta.tone}>{meta.label}</Pill>;
}

export function OperationStatusPill({ status }: { status: OperationStatus }) {
  const meta = OPERATION_STATUS[status];
  return <Pill tone={meta.tone}>{meta.label}</Pill>;
}

export function CommissionStatusPill({ status }: { status: CommissionStatus }) {
  const meta = COMMISSION_STATUS[status];
  return <Pill tone={meta.tone}>{meta.label}</Pill>;
}
