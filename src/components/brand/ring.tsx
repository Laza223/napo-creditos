import { Check } from "lucide-react";
import type * as React from "react";
import { cn } from "@/lib/utils";

/**
 * "El aro": el aro del logo como progreso de un plan. Un tramo por cuota.
 * Tramos pagos en tinta de marca; el que sigue se pinta según su estado (vencido, con pago
 * parcial o pendiente). Cuando se cierra, es el sello del Libre de Deuda.
 *
 * Nunca va solo: el número ("4 de 6") se escribe siempre al lado o adentro.
 */
export function Ring({
  total,
  paid,
  next = "pending",
  size = 120,
  stroke = 7,
  className,
  children,
  label,
}: {
  total: number;
  /** Cuotas pagadas al 100%. */
  paid: number;
  /** Estado de la primera cuota sin pagar. */
  next?: "pending" | "partial" | "overdue";
  size?: number;
  stroke?: number;
  className?: string;
  children?: React.ReactNode;
  label?: string;
}) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const complete = total > 0 && paid >= total;
  // Con muchas cuotas (más de 24) los tramos no se distinguen: se dibuja un arco continuo.
  const segmented = total > 0 && total <= 24;
  const slot = circumference / Math.max(1, total);
  const gap = segmented && total > 1 ? Math.min(6, slot * 0.22) : 0;
  const nextColor =
    next === "overdue" ? "var(--napo-danger)" : next === "partial" ? "var(--napo-warning)" : "var(--napo-line)";

  return (
    <div
      className={cn("relative inline-grid shrink-0 place-items-center", className)}
      style={{ width: size, height: size }}
      role="img"
      aria-label={label ?? `${paid} de ${total} cuotas pagas`}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
        {segmented ? (
          Array.from({ length: total }, (_, index) => {
            const isPaid = index < paid;
            const isNext = index === paid;
            return (
              <circle
                key={index}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                strokeWidth={stroke}
                strokeLinecap="butt"
                stroke={isPaid ? "var(--napo-ink)" : isNext ? nextColor : "var(--napo-hairline)"}
                strokeDasharray={`${slot - gap} ${circumference - (slot - gap)}`}
                strokeDashoffset={-(index * slot + gap / 2)}
                className="transition-[stroke] duration-300"
              />
            );
          })
        ) : (
          <>
            <circle cx={size / 2} cy={size / 2} r={radius} fill="none" strokeWidth={stroke} stroke="var(--napo-hairline)" />
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              strokeWidth={stroke}
              stroke="var(--napo-ink)"
              strokeDasharray={`${(circumference * paid) / Math.max(1, total)} ${circumference}`}
            />
          </>
        )}
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        {children ?? (complete ? <Check className="size-[38%] text-ink" strokeWidth={2.5} aria-hidden /> : null)}
      </div>
    </div>
  );
}
