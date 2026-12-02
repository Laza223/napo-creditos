import { FREQUENCY_PLURAL, planInstallmentCents } from "@/lib/business-rules";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { Currency, ProductPlan } from "@/types/domain";

/** Planes de cuotas de un producto, listos para leer en voz alta al cliente. */
export function PlanList({
  plans,
  currency,
  costCents,
  className,
}: {
  plans: ProductPlan[];
  currency: Currency;
  /** Solo para el Dueño: muestra la ganancia estimada de cada plan. */
  costCents?: number;
  className?: string;
}) {
  return (
    <ul className={cn("grid gap-1.5", className)}>
      {plans.map((plan) => {
        const profit = costCents === undefined ? null : plan.totalCents - costCents;
        return (
          <li key={plan.id} className="rounded-xl bg-field px-3.5 py-2.5">
            <p className="text-[15px] font-semibold text-ink">
              {plan.downPaymentCents ? (
                <>
                  <span className="num">{formatMoney(plan.downPaymentCents, currency)}</span> +{" "}
                </>
              ) : null}
              <span className="num">{plan.installmentsCount}</span> cuotas {FREQUENCY_PLURAL[plan.frequency]} de{" "}
              <span className="num">{formatMoney(planInstallmentCents(plan), currency)}</span>
            </p>
            <p className="mt-0.5 flex flex-wrap gap-x-3 text-sm text-fg-muted">
              <span>
                Total <span className="num">{formatMoney(plan.totalCents, currency)}</span>
              </span>
              {profit !== null ? (
                <span className={profit >= 0 ? "text-success-text" : "text-danger-text"}>
                  Ganancia est. <span className="num font-medium">{formatMoney(profit, currency)}</span>
                </span>
              ) : null}
            </p>
          </li>
        );
      })}
    </ul>
  );
}
