"use client";

import { Package, Plus } from "lucide-react";
import { useMemo } from "react";
import { Money } from "@/components/money/money";
import { EmptyState, PageHeader, StatusPill } from "@/components/shared/bits";
import { Button } from "@/components/ui/button";
import { FREQUENCY_PLURAL, planInstallmentCents } from "@/lib/business-rules";
import { CATEGORY_LABEL } from "@/lib/labels";
import { formatMoney } from "@/lib/money";
import { useDemoData } from "@/store/demo-store";
import { ownerCatalog } from "@/store/selectors";
import { ui } from "@/store/ui-store";

/** Stock del dueño: unidades, costo y ganancia por plan. Es la única pantalla donde se ve el costo. */
export default function OwnerStockPage() {
  const data = useDemoData();
  const catalog = useMemo(() => ownerCatalog(data), [data]);

  return (
    <>
      <PageHeader
        title="Stock"
        subtitle="Productos, costo y planes de cuotas."
        right={
          <Button variant="secondary" onClick={() => ui.show("product", { id: null })}>
            <Plus aria-hidden />
            Agregar
          </Button>
        }
      />
      {catalog.length === 0 ? (
        <EmptyState
          icon={Package}
          title="Todavía no cargaste productos"
          action={
            <Button onClick={() => ui.show("product", { id: null })}>
              <Plus aria-hidden />
              Cargar el primero
            </Button>
          }
        >
          Cargá el producto con su costo, las unidades que tenés y los planes de cuotas.
        </EmptyState>
      ) : (
        <div className="flex flex-col gap-3">
          {catalog.map(({ product, plans, soldCount }) => (
            <article key={product.id} className="rounded-2xl border border-hairline bg-surface p-4">
              <div className="flex items-start gap-3">
                {product.imageDataUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={product.imageDataUrl} alt="" className="size-14 shrink-0 rounded-xl border border-hairline object-cover" />
                ) : null}
                <div className="min-w-0 flex-1">
                  <h2 className="text-lg leading-tight font-semibold text-fg">{product.name}</h2>
                  <p className="mt-0.5 text-[0.875rem] text-fg-muted">
                    {CATEGORY_LABEL[product.category]}
                    {product.identifier ? (
                      <>
                        {" "}
                        · {product.identifierLabel} <span className="font-mono">{product.identifier}</span>
                      </>
                    ) : null}
                  </p>
                </div>
                <StatusPill
                  tone={!product.active ? "neutral" : product.stock < 1 ? "danger" : product.stock === 1 ? "warning" : "success"}
                  icon={null}
                >
                  {!product.active ? "Pausado" : product.stock < 1 ? "Sin stock" : product.stock === 1 ? "Queda 1" : `${product.stock} unidades`}
                </StatusPill>
              </div>

              <dl className="mt-3 grid grid-cols-2 gap-3 border-y border-hairline py-3">
                <div>
                  <dt className="text-[0.875rem] text-fg-muted">Costo</dt>
                  <dd>
                    <Money cents={product.costCents} currency={product.currency} className="text-lg font-bold text-fg" />
                  </dd>
                </div>
                <div>
                  <dt className="text-[0.875rem] text-fg-muted">Vendidos</dt>
                  <dd className="num text-lg font-bold text-fg">{soldCount}</dd>
                </div>
              </dl>

              <ul className="divide-y divide-hairline">
                {plans.map((plan) => (
                  <li key={plan.id} className="flex items-baseline justify-between gap-3 py-2.5">
                    <span className="min-w-0 text-[0.9375rem] text-fg">
                      {plan.downPaymentCents > 0 ? `${formatMoney(plan.downPaymentCents, product.currency)} + ` : ""}
                      {plan.installmentsCount} {FREQUENCY_PLURAL[plan.frequency]} de{" "}
                      <span className="num font-semibold">{formatMoney(planInstallmentCents(plan), product.currency)}</span>
                    </span>
                    <span className="shrink-0 text-right text-[0.875rem] text-fg-muted">
                      ganás <Money cents={plan.totalCents - product.costCents} currency={product.currency} className="font-semibold text-success-text" />
                    </span>
                  </li>
                ))}
              </ul>

              <Button variant="secondary" block className="mt-2" onClick={() => ui.show("product", { id: product.id })}>
                Editar producto y stock
              </Button>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
