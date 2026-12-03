"use client";

import { MessageCircle, Package } from "lucide-react";
import { useMemo } from "react";
import { EmptyState, PageHeader, StatusPill } from "@/components/shared/bits";
import { Button } from "@/components/ui/button";
import { FREQUENCY_PLURAL, planInstallmentCents } from "@/lib/business-rules";
import { CATEGORY_LABEL } from "@/lib/labels";
import { formatMoney } from "@/lib/money";
import { catalogMessage, openWhatsapp, whatsappUrl } from "@/lib/whatsapp";
import { useBrand, useDemoData } from "@/store/demo-store";
import { sellerCatalog } from "@/store/selectors";
import { ui } from "@/store/ui-store";

/** Catálogo del vendedor: planes y precios para mostrar y compartir. El costo no llega a esta pantalla. */
export default function SellerCatalogPage() {
  const data = useDemoData();
  const brand = useBrand();
  const catalog = useMemo(() => sellerCatalog(data), [data]);

  return (
    <>
      <PageHeader title="Catálogo" subtitle="Lo que hay para vender hoy, con sus planes." />
      {catalog.length === 0 ? (
        <EmptyState icon={Package} title="No hay productos a la venta">
          Cuando el dueño cargue productos, aparecen acá con sus planes.
        </EmptyState>
      ) : (
        <div className="flex flex-col gap-3">
          {catalog.map(({ product, plans }) => {
            const out = product.stock < 1;
            return (
              <article key={product.id} className="rounded-2xl border border-hairline bg-surface p-4">
                <div className="flex items-start gap-3">
                  {product.imageDataUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={product.imageDataUrl} alt="" className="size-16 shrink-0 rounded-xl border border-hairline object-cover" />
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
                  <StatusPill tone={out ? "danger" : product.stock === 1 ? "warning" : "success"} icon={null}>
                    {out ? "Sin stock" : product.stock === 1 ? "Queda 1" : `Quedan ${product.stock}`}
                  </StatusPill>
                </div>

                <ul className="mt-3 divide-y divide-hairline border-y border-hairline">
                  {plans.map((plan) => (
                    <li key={plan.id} className="py-2.5">
                      <p className="text-base font-semibold text-fg">
                        {plan.installmentsCount} cuotas {FREQUENCY_PLURAL[plan.frequency]} de{" "}
                        <span className="num">{formatMoney(planInstallmentCents(plan), product.currency)}</span>
                      </p>
                      <p className="text-[0.875rem] text-fg-muted">
                        {plan.downPaymentCents > 0 ? `Entrega inicial de ${formatMoney(plan.downPaymentCents, product.currency)} · ` : "Sin entrega inicial · "}
                        total {formatMoney(plan.totalCents, product.currency)}
                      </p>
                    </li>
                  ))}
                </ul>

                <div className="mt-3 grid grid-cols-[3fr_2fr] gap-2">
                  <Button variant="whatsapp"
                    block
                    className="h-auto min-h-12 py-1 text-left leading-tight whitespace-normal"
                    onClick={() =>
                      openWhatsapp(
                        whatsappUrl(
                          null,
                          catalogMessage({
                            brand,
                            productName: product.name,
                            identifierLabel: null,
                            identifier: null,
                            currency: product.currency,
                            plans,
                          }),
                        ),
                      )
                    }
                  >
                    <MessageCircle aria-hidden />
                    Mandar por WhatsApp
                  </Button>
                  <Button block disabled={out} onClick={() => ui.show("sale", { productId: product.id })}>
                    Vender
                  </Button>
                </div>
                {out ? <p className="mt-2 text-[0.875rem] text-fg-muted">No se puede vender hasta que el dueño cargue más unidades.</p> : null}
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}
