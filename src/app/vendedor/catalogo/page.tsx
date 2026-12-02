"use client";

import { Package, ShoppingBag } from "lucide-react";
import { useMemo, useState } from "react";
import { CATEGORY_SINGULAR, EmptyState, ProductThumb, SearchInput, WhatsAppButton } from "@/components/shared/bits";
import { Segmented } from "@/components/shared/form-drawer";
import { PlanList } from "@/components/shared/plan-list";
import { PageHeader } from "@/components/shared/portal-shell";
import { Button } from "@/components/ui/button";
import { catalogMessage, whatsappUrl } from "@/lib/whatsapp";
import { useDemoData } from "@/store/demo-store";
import { useUi } from "@/store/ui-store";
import type { ProductCategory } from "@/types/domain";

type Filter = "all" | ProductCategory;

/**
 * Catálogo en vivo del vendedor. REGLA: nunca muestra costo ni margen del dueño,
 * solo productos activos con stock.
 */
export default function SellerCatalogPage() {
  const data = useDemoData();
  const openSale = useUi((s) => s.openSale);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");

  const products = useMemo(
    () =>
      data.products
        .filter((p) => p.active && p.stock > 0)
        .filter((p) => filter === "all" || p.category === filter)
        .filter((p) => p.name.toLowerCase().includes(query.trim().toLowerCase())),
    [data.products, filter, query],
  );

  return (
    <div className="grid gap-5">
      <PageHeader title="Catálogo" description="Lo que hay en stock hoy, con los planes listos para pasar." />
      <SearchInput value={query} onChange={setQuery} placeholder="Buscar producto" />
      <div className="overflow-x-auto no-scrollbar">
        <div className="min-w-[440px]">
          <Segmented<Filter>
            ariaLabel="Rubro"
            value={filter}
            onChange={setFilter}
            options={[
              { value: "all", label: "Todos" },
              { value: "vehiculo", label: "Vehículos" },
              { value: "celular", label: "Celulares" },
              { value: "electrodomestico", label: "Electro" },
            ]}
          />
        </div>
      </div>

      {products.length === 0 ? (
        <EmptyState icon={Package} title="No hay productos para mostrar" description="Probá con otro rubro o búsqueda." />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {products.map((product) => {
            const plans = data.plans.filter((p) => p.productId === product.id);
            const share = whatsappUrl(
              null,
              catalogMessage({
                brand: data.brand,
                productName: product.name,
                identifierLabel: product.identifierLabel,
                identifier: product.identifier,
                currency: product.currency,
                plans,
              }),
              data.brand,
            );
            return (
              <li key={product.id} className="flex flex-col rounded-2xl bg-surface p-4 shadow-card">
                <div className="flex gap-4">
                  <ProductThumb category={product.category} imageDataUrl={product.imageDataUrl} name={product.name} className="size-24 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold tracking-[0.1em] text-fg-subtle uppercase">
                      {CATEGORY_SINGULAR[product.category]}
                    </p>
                    <h2 className="mt-0.5 font-display text-[17px] leading-snug font-semibold text-ink">{product.name}</h2>
                    <p className="mt-1 text-sm text-fg-muted">
                      {product.stock === 1 ? (
                        <span className="font-medium text-warning-text">¡Queda 1!</span>
                      ) : (
                        <>
                          Stock: <span className="num font-medium text-ink">{product.stock}</span>
                        </>
                      )}
                    </p>
                    {product.identifier ? (
                      <p className="num mt-0.5 truncate text-sm text-fg-subtle">
                        {product.identifierLabel}: {product.identifier}
                      </p>
                    ) : null}
                  </div>
                </div>
                <PlanList plans={plans} currency={product.currency} className="mt-4" />
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <WhatsAppButton url={share}>Compartir</WhatsAppButton>
                  <Button onClick={() => openSale({ productId: product.id })}>
                    <ShoppingBag /> Vender
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
