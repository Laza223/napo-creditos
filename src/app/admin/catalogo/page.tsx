"use client";

import { History, Minus, Package, Pencil, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { ProductFormDrawer } from "@/components/admin/product-form-drawer";
import { CATEGORY_LABEL, CATEGORY_SINGULAR, EmptyState, ProductThumb, SearchInput } from "@/components/shared/bits";
import { Segmented } from "@/components/shared/form-drawer";
import { Money } from "@/components/shared/money";
import { PlanList } from "@/components/shared/plan-list";
import { PageHeader } from "@/components/shared/portal-shell";
import { Pill } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { formatDateTime } from "@/lib/dates";
import { handleResult } from "@/lib/feedback";
import { demoActions, useDemoData } from "@/store/demo-store";
import { teamMember } from "@/store/selectors";
import type { Product, ProductCategory } from "@/types/domain";

type Filter = "all" | ProductCategory;

const REASON_LABEL = { alta: "Alta", ajuste: "Ajuste", venta: "Venta", devolucion: "Devolución" } as const;

export default function OwnerCatalogPage() {
  const data = useDemoData();
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<{ open: boolean; id: string | null }>({ open: false, id: null });
  const [historyId, setHistoryId] = useState<string | null>(null);

  const products = useMemo(
    () =>
      data.products
        .filter((p) => filter === "all" || p.category === filter)
        .filter((p) => `${p.name} ${p.identifier ?? ""}`.toLowerCase().includes(query.trim().toLowerCase())),
    [data.products, filter, query],
  );
  const historyProduct = historyId ? data.products.find((p) => p.id === historyId) : undefined;
  const movements = historyId
    ? data.stockMovements.filter((m) => m.productId === historyId).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
    : [];

  return (
    <div className="grid gap-5">
      <PageHeader
        title="Catálogo e inventario"
        description="Stock, costos, ganancia estimada y planes de cuotas."
        actions={
          <Button onClick={() => setEditing({ open: true, id: null })}>
            <Plus /> Nuevo producto
          </Button>
        }
      />
      <SearchInput value={query} onChange={setQuery} placeholder="Buscar por nombre, IMEI o patente" />
      <div className="overflow-x-auto no-scrollbar">
        <div className="min-w-[520px]">
          <Segmented<Filter>
            ariaLabel="Rubro"
            value={filter}
            onChange={setFilter}
            options={[
              { value: "all", label: "Todos" },
              ...(Object.keys(CATEGORY_LABEL) as ProductCategory[]).map((c) => ({ value: c, label: CATEGORY_LABEL[c] })),
            ]}
          />
        </div>
      </div>

      {products.length === 0 ? (
        <EmptyState icon={Package} title="No hay productos con ese filtro" />
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {products.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              onEdit={() => setEditing({ open: true, id: product.id })}
              onHistory={() => setHistoryId(product.id)}
            />
          ))}
        </ul>
      )}

      <ProductFormDrawer productId={editing.id} open={editing.open} onClose={() => setEditing({ open: false, id: null })} />

      <Sheet open={Boolean(historyId)} onOpenChange={(open) => (open ? null : setHistoryId(null))}>
        <SheetContent side="right" className="w-full max-w-md overflow-y-auto sm:max-w-md">
          <SheetHeader>
            <SheetTitle className="font-display text-lg text-ink">Movimientos de stock</SheetTitle>
            <SheetDescription>{historyProduct?.name}</SheetDescription>
          </SheetHeader>
          <ul className="divide-y divide-hairline px-4 pb-6">
            {movements.map((movement) => (
              <li key={movement.id} className="flex items-center gap-3 py-3">
                <span
                  className={
                    movement.delta > 0
                      ? "num flex size-10 items-center justify-center rounded-full bg-success-tint font-semibold text-success-text"
                      : "num flex size-10 items-center justify-center rounded-full bg-danger-tint font-semibold text-danger-text"
                  }
                >
                  {movement.delta > 0 ? `+${movement.delta}` : movement.delta}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-ink">
                    {REASON_LABEL[movement.reason]}
                    {movement.note ? ` · ${movement.note}` : ""}
                  </p>
                  <p className="num text-sm text-fg-muted">
                    {formatDateTime(movement.createdAt)} · {teamMember(data, movement.actorId)?.firstName}
                  </p>
                </div>
                <span className="num text-sm text-fg-muted">quedan {movement.stockAfter}</span>
              </li>
            ))}
          </ul>
        </SheetContent>
      </Sheet>
    </div>
  );
}

function ProductCard({ product, onEdit, onHistory }: { product: Product; onEdit: () => void; onHistory: () => void }) {
  const data = useDemoData();
  const plans = data.plans.filter((p) => p.productId === product.id);

  function adjust(delta: number) {
    handleResult(
      demoActions.adjustStock({ productId: product.id, delta, note: "Ajuste rápido" }),
      (r) => `Stock de ${r.product.name}: ${r.product.stock}`,
    );
  }

  return (
    <li className="flex flex-col rounded-2xl bg-surface p-4 shadow-card">
      <div className="flex gap-4">
        <ProductThumb category={product.category} imageDataUrl={product.imageDataUrl} name={product.name} className="size-24 shrink-0" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold tracking-[0.1em] text-fg-subtle uppercase">{CATEGORY_SINGULAR[product.category]}</span>
            {!product.active ? <Pill tone="neutral">Oculto</Pill> : null}
          </div>
          <h2 className="mt-0.5 font-display text-[17px] leading-snug font-semibold text-ink">{product.name}</h2>
          {product.identifier ? (
            <p className="num truncate text-sm text-fg-subtle">
              {product.identifierLabel}: {product.identifier}
            </p>
          ) : null}
          <p className="mt-1 text-sm text-fg-muted">
            Costo <Money cents={product.costCents} currency={product.currency} className="font-semibold text-ink" />
          </p>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-field p-2 pl-4">
        <div className="flex items-center gap-2">
          <span className="text-sm text-fg-muted">Stock</span>
          <span className="num font-display text-2xl font-semibold text-ink">{product.stock}</span>
          {product.stock === 0 ? <Pill tone="danger">Sin stock</Pill> : product.stock === 1 ? <Pill tone="warning">Queda 1</Pill> : null}
        </div>
        <div className="flex gap-1.5">
          <Button variant="outline" size="icon" aria-label="Restar 1 al stock" onClick={() => adjust(-1)} disabled={product.stock === 0}>
            <Minus />
          </Button>
          <Button variant="outline" size="icon" aria-label="Sumar 1 al stock" onClick={() => adjust(1)}>
            <Plus />
          </Button>
        </div>
      </div>

      <PlanList plans={plans} currency={product.currency} costCents={product.costCents} className="mt-3" />

      <div className="mt-4 grid grid-cols-2 gap-2">
        <Button variant="outline" onClick={onHistory}>
          <History /> Historial
        </Button>
        <Button variant="outline" onClick={onEdit}>
          <Pencil /> Editar
        </Button>
      </div>
    </li>
  );
}
