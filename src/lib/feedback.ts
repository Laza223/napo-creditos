"use client";

import { toast } from "sonner";
import { formatMoney } from "@/lib/money";
import type { CommandResult, CommissionChange } from "@/store/commands";
import type { DemoData } from "@/store/demo-data";
import { demoActions } from "@/store/demo-store";
import { customerById, fullName, teamMember } from "@/store/selectors";

/**
 * Aviso de una acción de 1 toque (aprobar, rechazar, confirmar transferencia) con "Deshacer".
 * No se pregunta antes: se hace y se deja volver atrás unos segundos.
 */
export function toastWithUndo(message: string, description?: string): void {
  const token = demoActions.undoToken();
  toast.success(message, {
    description,
    duration: 8000,
    action: {
      label: "Deshacer",
      onClick: () => {
        if (demoActions.undo(token)) toast("Listo, quedó como estaba.");
        else toast.error("Ya no se puede deshacer: hubo otro cambio después.");
      },
    },
  });
}

/** Toasts en vivo cuando una acción cambió el estado de alguna comisión. */
export function notifyCommissionChanges(changes: CommissionChange[], data: DemoData): void {
  for (const change of changes) {
    const seller = teamMember(data, change.sellerId)?.firstName ?? "el vendedor";
    const operation = data.operations.find((o) => o.id === change.operationId);
    const customer = operation ? fullName(customerById(data, operation.customerId)) : "";
    const amount = formatMoney(change.amountCents, change.currency);
    if (change.to === "eligible") {
      toast.success(`Comisión de ${seller} lista para pagar`, {
        description: `${customer} · ${amount}. La Cuota 1 ya está pagada y rendida.`,
        duration: 7000,
      });
    } else if (change.to === "pending" && change.from === "eligible") {
      toast.warning(`La comisión de ${seller} quedó pendiente de nuevo`, {
        description: `${customer} · ${amount}. La Cuota 1 ya no figura pagada y rendida.`,
        duration: 7000,
      });
    }
    // La liquidación ya avisa con su propio toast (con "Deshacer"): acá no se repite.
  }
}

/** Muestra el error de un comando o, si salió bien, el mensaje + cambios de comisiones. */
export function handleResult<T>(
  result: CommandResult<T>,
  success: string | null | ((result: Extract<CommandResult<T>, { ok: true }>) => string | null),
  description?: string,
): result is Extract<CommandResult<T>, { ok: true }> {
  if (!result.ok) {
    toast.error(result.error);
    return false;
  }
  const ok = result as Extract<CommandResult<T>, { ok: true }>;
  const message = typeof success === "function" ? success(ok) : success;
  if (message) toast.success(message, description ? { description } : undefined);
  notifyCommissionChanges(ok.commissionChanges, ok.data);
  return true;
}
