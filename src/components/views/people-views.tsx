"use client";

import { Banknote, KeyRound, MessageCircle, Search, ShoppingBag, UserPlus, UserRound } from "lucide-react";
import { useMemo, useState } from "react";
import { MoneyStack } from "@/components/money/money";
import { EmptyState, Initials, KeyValue, PageHeader, Panel, Row, Section, StatusPill } from "@/components/shared/bits";
import { TextInput } from "@/components/shared/fields";
import { Button } from "@/components/ui/button";
import { OperationCard } from "@/components/views/operation-views";
import { absoluteUrl } from "@/lib/browser";
import { formatDni, formatPhone } from "@/lib/codes";
import { handleResult } from "@/lib/feedback";
import { formatByCurrency, hasAny } from "@/lib/money";
import { accessMessage, openWhatsapp, whatsappUrl } from "@/lib/whatsapp";
import { demoActions, useBrand, useDemoData, useSession, useToday } from "@/store/demo-store";
import { customerBalance, customerOperations, fullName, matchesQuery } from "@/store/selectors";
import { ui } from "@/store/ui-store";

/** Buscador grande: lo primero que se usa en la calle. */
export function SearchBox({ value, onChange, placeholder = "Buscar por nombre o DNI" }: { value: string; onChange: (value: string) => void; placeholder?: string }) {
  return (
    <div className="relative">
      <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-fg-subtle" aria-hidden />
      <TextInput
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="pl-12"
        enterKeyHint="search"
        autoComplete="off"
      />
    </div>
  );
}

export function CustomerListView({ base }: { base: "/admin" | "/vendedor" }) {
  const data = useDemoData();
  const today = useToday();
  const [query, setQuery] = useState("");
  const rows = useMemo(
    () =>
      data.customers
        .filter((customer) => matchesQuery(customer, query))
        .map((customer) => ({ customer, balance: customerBalance(data, customer.id, today) }))
        .sort((a, b) => {
          const overdue = Number(hasAny(b.balance.overdue)) - Number(hasAny(a.balance.overdue));
          return overdue !== 0 ? overdue : fullName(a.customer).localeCompare(fullName(b.customer), "es");
        }),
    [data, today, query],
  );

  return (
    <>
      <PageHeader
        title="Clientes"
        subtitle={`${data.customers.length} en total`}
        right={
          <Button variant="secondary" onClick={() => ui.show("customerForm", true)}>
            <UserPlus aria-hidden />
            Agregar
          </Button>
        }
      />
      <SearchBox value={query} onChange={setQuery} />
      {rows.length === 0 ? (
        <EmptyState icon={UserRound} title="No hay clientes con ese nombre o DNI" className="mt-4" action={
          <Button variant="secondary" onClick={() => ui.show("customerForm", true)}>
            <UserPlus aria-hidden />
            Cargar cliente nuevo
          </Button>
        }>
          Revisá cómo está escrito o cargalo como cliente nuevo.
        </EmptyState>
      ) : (
        <Panel className="mt-4">
          {rows.map(({ customer, balance }) => (
            <Row
              key={customer.id}
              href={`${base}/clientes/${customer.id}`}
              leading={<Initials name={fullName(customer)} />}
              title={fullName(customer)}
              subtitle={
                balance.activeCount === 0
                  ? "Sin deuda"
                  : `Debe ${formatByCurrency(balance.outstanding)}`
              }
              right={hasAny(balance.overdue) ? <StatusPill tone="danger">Vencido</StatusPill> : null}
            />
          ))}
        </Panel>
      )}
    </>
  );
}

export function CustomerDetailView({ base, customerId }: { base: "/admin" | "/vendedor"; customerId: string }) {
  const data = useDemoData();
  const today = useToday();
  const brand = useBrand();
  const session = useSession();
  const isOwner = session?.role === "owner";
  const customer = data.customers.find((c) => c.id === customerId);

  if (!customer) {
    return (
      <>
        <PageHeader title="Cliente" backHref={`${base}/clientes`} />
        <EmptyState icon={UserRound} title="No encontramos a ese cliente">
          Puede que se haya borrado al reiniciar la demo. Volvé a la lista de clientes.
        </EmptyState>
      </>
    );
  }

  const operations = customerOperations(data, customer.id, today);
  const balance = customerBalance(data, customer.id, today);
  const sendAccess = () =>
    openWhatsapp(
      whatsappUrl(
        customer.phone,
        accessMessage({ brand, customerFirstName: customer.firstName, dni: customer.dni, pin: customer.pin, portalUrl: absoluteUrl("/login") }),
        brand,
      ),
    );

  return (
    <>
      <PageHeader title={fullName(customer)} subtitle={`DNI ${formatDni(customer.dni)}`} backHref={`${base}/clientes`} />

      <div className="rounded-2xl border border-hairline bg-surface p-4">
        <p className="text-[0.9375rem] text-fg-muted">{balance.activeCount === 0 ? "No debe nada" : "Debe en total"}</p>
        <MoneyStack value={balance.outstanding} className="mt-1" rowClassName="text-[2rem] leading-tight font-bold text-fg" />
        {hasAny(balance.overdue) ? (
          <StatusPill tone="danger" className="mt-2">
            Vencido: {formatByCurrency(balance.overdue)}
          </StatusPill>
        ) : balance.activeCount > 0 ? (
          <StatusPill tone="success" className="mt-2">
            Al día
          </StatusPill>
        ) : null}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button variant="secondary" block onClick={() => ui.show("sale", { customerId: customer.id })}>
          <ShoppingBag aria-hidden />
          Venderle
        </Button>
        <Button variant="secondary" block onClick={() => ui.show("loan", { customerId: customer.id })}>
          <Banknote aria-hidden />
          Prestarle
        </Button>
      </div>

      <Section title="Sus ventas y préstamos">
        {operations.length === 0 ? (
          <EmptyState icon={ShoppingBag} title="Todavía no tiene ventas ni préstamos">
            Cargale una venta en cuotas o un préstamo con los botones de arriba.
          </EmptyState>
        ) : (
          <div className="flex flex-col gap-3">
            {operations.map((row) => (
              <OperationCard key={row.operation.id} row={row} href={`${base}/operaciones/${row.operation.id}`} canCollect />
            ))}
          </div>
        )}
      </Section>

      <Section title="Sus datos">
        <dl className="divide-y divide-hairline rounded-2xl border border-hairline bg-surface px-4">
          <KeyValue label="Celular">
            <span className="num">{formatPhone(customer.phone)}</span>
          </KeyValue>
          {customer.address ? <KeyValue label="Dirección">{customer.address}</KeyValue> : null}
          {customer.notes ? <KeyValue label="Notas">{customer.notes}</KeyValue> : null}
          <KeyValue label="Código para entrar">
            <span className="font-mono tracking-[0.1em]">{customer.pin}</span>
          </KeyValue>
        </dl>
        <div className="mt-3 flex flex-col gap-2">
          <Button variant="whatsapp" block onClick={sendAccess}>
            <MessageCircle aria-hidden />
            Mandarle el acceso por WhatsApp
          </Button>
          {isOwner ? (
            <Button
              variant="ghost"
              block
              onClick={() => {
                const result = demoActions.resetCustomerPin({ customerId: customer.id });
                handleResult(result, "Código nuevo generado", "El anterior ya no sirve. Mandale el nuevo por WhatsApp.");
              }}
            >
              <KeyRound aria-hidden />
              Generar un código nuevo
            </Button>
          ) : null}
        </div>
      </Section>
    </>
  );
}
