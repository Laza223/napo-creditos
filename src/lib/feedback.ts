"use client";

import { toast } from "sonner";
import { formatMoney } from "@/lib/money";
import type { CommandResult, CommissionChange } from "@/store/commands";
import type { DemoData } from "@/store/demo-data";
import { customerById, fullName, teamMember } from "@/store/selectors";

/** Toasts en vivo cuando una acción cambió el estado de alguna comisión. */
export function notifyCommissionChanges(changes: CommissionChange[], data: DemoData): void {
  for (const change of changes) {
    const seller = teamMember(data, change.sellerId)?.firstName ?? "el vendedor";
    const operation = data.operations.find((o) => o.id === change.operationId);
    const customer = operation ? fullName(customerById(data, operation.customerId)) : "";
    const amount = formatMoney(change.amountCents, change.currency);
    if (change.to === "eligible") {
      toast.success(`Se habilitó la comisión de ${seller}`, {
        description: `${customer} · ${amount}. La Cuota 1 ya está pagada y rendida.`,
        duration: 7000,
      });
    } else if (change.to === "pending" && change.from === "eligible") {
      toast.warning(`La comisión de ${seller} volvió a pendiente`, {
        description: `${customer} · ${amount}. La Cuota 1 ya no está pagada y rendida.`,
        duration: 7000,
      });
    } else if (change.to === "paid") {
      toast.success(`Comisión liquidada a ${seller}`, { description: `${customer} · ${amount}` });
    }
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
