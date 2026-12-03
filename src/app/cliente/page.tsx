"use client";

import { Award, ChevronRight, MessageCircle, PartyPopper } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { Ring } from "@/components/brand/ring";
import { Money } from "@/components/money/money";
import { CopyButton, Notice, Section, StatusPill } from "@/components/shared/bits";
import { Button } from "@/components/ui/button";
import { OperationRing } from "@/components/views/operation-views";
import { installmentLabel } from "@/lib/business-rules";
import { diffDays, formatDayLong } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { customerPaidNoticeMessage, openWhatsapp, whatsappUrl } from "@/lib/whatsapp";
import { useBrand, useCurrentCustomer, useDemoData, useOwnerName, useToday } from "@/store/demo-store";
import { certificateOf, customerNextInstallment, customerOperations, fullName } from "@/store/selectors";
import { ui } from "@/store/ui-store";

/** "en 2 días", "mañana", "hoy", "hace 3 días". */
function relativeDay(due: string, today: string): string {
  const days = diffDays(today, due);
  if (days === 0) return "hoy";
  if (days === 1) return "mañana";
  if (days > 1) return `en ${days} días`;
  if (days === -1) return "ayer";
  return `hace ${-days} días`;
}

export default function CustomerHomePage() {
  const data = useDemoData();
  const today = useToday();
  const brand = useBrand();
  const ownerName = useOwnerName();
  const customer = useCurrentCustomer();
  const customerId = customer?.id ?? "";

  const next = useMemo(() => customerNextInstallment(data, customerId, today), [data, customerId, today]);
  const operations = useMemo(() => customerOperations(data, customerId, today), [data, customerId, today]);
  const active = operations.filter((row) => row.operation.status === "active");
  const done = operations.filter((row) => row.operation.status === "completed");
  if (!customer) return null;

  const overdue = next?.status === "overdue";

  return (
    <>
      <h1 className="text-2xl leading-tight font-semibold text-fg">Hola, {customer.firstName}</h1>

      {next ? (
        <>
          <section className="mt-4 rounded-2xl border border-hairline bg-surface p-5 shadow-card" aria-labelledby="next-title">
            <h2 id="next-title" className="text-lg font-semibold text-fg">
              Tu próxima cuota
            </h2>
            <p className="mt-0.5 text-[0.9375rem] text-fg-muted">
              {installmentLabel(next.installment.number)} de {next.row.operation.installmentsCount} · {next.row.operation.itemName}
            </p>
            <Money cents={next.owedCents} currency={next.row.operation.currency} className="mt-3 block text-[3rem] leading-none font-bold text-fg" />
            <p className="mt-3 text-lg leading-snug text-fg">
              {overdue ? "Venció el " : "Vence el "}
              <strong>{formatDayLong(next.installment.dueDate)}</strong>
              <span className="text-fg-muted"> ({relativeDay(next.installment.dueDate, today)})</span>
            </p>
            <StatusPill tone={overdue ? "danger" : "success"} className="mt-3 h-9 px-3.5 text-[0.9375rem]">
              {overdue ? "Tenés esta cuota vencida" : "Estás al día"}
            </StatusPill>
            {next.installment.paidCents > 0 ? (
              <p className="mt-3 text-[0.9375rem] text-fg-muted">
                Ya pagaste {formatMoney(next.installment.paidCents, next.row.operation.currency)} de esta cuota.
              </p>
            ) : null}
          </section>

          <Section title="Cómo pagar">
            <div className="rounded-2xl border border-hairline bg-surface p-5 shadow-card">
              <p className="text-base leading-snug text-fg">
                <strong>1.</strong> Transferí desde tu banco o billetera a este alias:
              </p>
              <p className="mt-3 rounded-2xl border-2 border-dashed border-line bg-surface px-3 py-5 text-center font-mono text-[1.125rem] leading-tight font-bold break-all text-fg">
                {brand.transferAlias}
              </p>
              <p className="mt-2 text-center text-[0.9375rem] text-fg-muted">A nombre de {brand.transferHolder}</p>
              <CopyButton
                variant="secondary"
                size="lg"
                block
                className="mt-4 h-16 text-lg whitespace-normal"
                text={brand.transferAlias}
                copiedLabel="Copiado. Pegalo en tu banco o billetera"
                toastMessage="Alias copiado. Abrí tu banco o billetera y pegalo."
              >
                Copiar alias
              </CopyButton>

              <p className="mt-6 text-base leading-snug text-fg">
                <strong>2.</strong> Cuando hayas transferido, avisale a {ownerName} así te manda el recibo:
              </p>
              <Button variant="whatsapp"
                size="lg"
                block
                className="mt-3 h-16 text-lg"
                onClick={() =>
                  openWhatsapp(
                    whatsappUrl(
                      brand.whatsapp,
                      customerPaidNoticeMessage({
                        brand,
                        customerFullName: fullName(customer),
                        dni: customer.dni,
                        itemName: next.row.operation.itemName,
                        installmentNumber: next.installment.number,
                        amountCents: next.owedCents,
                        currency: next.row.operation.currency,
                      }),
                      brand,
                    ),
                  )
                }
              >
                <MessageCircle aria-hidden />
                Avisar que pagué
              </Button>

              <Button
                variant="ghost"
                block
                className="mt-4 h-auto min-h-12 py-2 whitespace-normal"
                onClick={() =>
                  openWhatsapp(
                    whatsappUrl(
                      null,
                      `Hola, ¿me ayudás a pagar mi cuota de ${brand.brandName}? Son ${formatMoney(next.owedCents, next.row.operation.currency)} y se transfieren al alias ${brand.transferAlias} (a nombre de ${brand.transferHolder}). ¡Gracias!`,
                    ),
                  )
                }
              >
                Pedirle a un familiar que me ayude a pagar
              </Button>
            </div>
            <p className="mt-3 text-[0.9375rem] leading-snug text-fg-muted">
              También podés pagarle en efectivo a tu cobrador. Siempre te tiene que dar un recibo.
            </p>
          </Section>
        </>
      ) : (
        <Notice tone="success" icon={PartyPopper} className="mt-4" title="No debés nada">
          No tenés cuotas para pagar. Gracias por estar al día.
        </Notice>
      )}

      {active.length > 0 ? (
        <Section title="Lo que estás pagando">
          <div className="flex flex-col gap-3">
            {active.map((row) => (
              <Link
                key={row.operation.id}
                href={`/cliente/operaciones/${row.operation.id}`}
                className="flex items-center gap-4 rounded-2xl border border-hairline bg-surface p-4 shadow-card hover:bg-field"
              >
                <OperationRing row={row} size={96} />
                <span className="min-w-0 flex-1">
                  <span className="block text-lg leading-tight font-semibold text-fg">{row.operation.itemName}</span>
                  <span className="mt-1 block text-base text-fg">
                    Pagaste {row.summary.paidCount} de {row.summary.totalCount} cuotas
                  </span>
                  <span className="mt-0.5 block text-[0.9375rem] text-fg-muted">
                    Te falta pagar {formatMoney(row.summary.outstandingCents, row.operation.currency)}
                  </span>
                  <span className="mt-2 block text-[0.9375rem] font-semibold text-fg underline">Ver mis cuotas</span>
                </span>
                <ChevronRight className="size-6 shrink-0 text-fg-faint" aria-hidden />
              </Link>
            ))}
          </div>
        </Section>
      ) : null}

      {done.length > 0 ? (
        <Section title="Ya terminaste de pagar">
          <div className="flex flex-col gap-3">
            {done.map((row) => {
              const certificate = certificateOf(data, row.operation.id);
              return (
                <div key={row.operation.id} className="rounded-2xl border border-hairline bg-surface p-4 shadow-card">
                  <div className="flex items-center gap-4">
                    <Ring total={row.summary.totalCount} paid={row.summary.totalCount} size={64} stroke={5} />
                    <div className="min-w-0 flex-1">
                      <p className="text-lg leading-tight font-semibold text-fg">{row.operation.itemName}</p>
                      <p className="mt-1 text-base text-fg-muted">Ya está todo pago. No debés nada.</p>
                    </div>
                  </div>
                  {certificate ? (
                    <Button variant="secondary" size="lg" block className="mt-4" onClick={() => ui.show("certificate", certificate.code)}>
                      <Award aria-hidden />
                      Ver mi Libre de Deuda
                    </Button>
                  ) : null}
                </div>
              );
            })}
          </div>
        </Section>
      ) : null}
    </>
  );
}
