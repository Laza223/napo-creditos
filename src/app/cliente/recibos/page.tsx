"use client";

import { Award, ReceiptText } from "lucide-react";
import { useMemo } from "react";
import { Money } from "@/components/money/money";
import { EmptyState, PageHeader, Panel, Row, Section } from "@/components/shared/bits";
import { formatDayLong, isoToDayKey } from "@/lib/dates";
import { useCurrentCustomer, useDemoData } from "@/store/demo-store";
import { customerReceipts, paymentTotal } from "@/store/selectors";
import { ui } from "@/store/ui-store";

export default function CustomerReceiptsPage() {
  const data = useDemoData();
  const customer = useCurrentCustomer();
  const customerId = customer?.id ?? "";
  const receipts = useMemo(() => customerReceipts(data, customerId), [data, customerId]);
  const certificates = useMemo(
    () => data.certificates.filter((c) => c.customerId === customerId && c.status === "valid"),
    [data, customerId],
  );

  return (
    <>
      <PageHeader title="Tus recibos" subtitle="Cada pago que hiciste tiene su recibo. Tocá uno para verlo o mandarlo." />

      {certificates.length > 0 ? (
        <Section title="Tus Libre de Deuda">
          <Panel>
            {certificates.map((certificate) => {
              const operation = data.operations.find((o) => o.id === certificate.operationId);
              return (
                <Row
                  key={certificate.id}
                  leading={<Award className="size-7 text-success-text" aria-hidden />}
                  title={operation?.itemName ?? "Libre de Deuda"}
                  subtitle={
                    <>
                      Terminaste de pagar el {formatDayLong(isoToDayKey(certificate.issuedAt), { weekday: false, withYear: true })}
                    </>
                  }
                  onClick={() => ui.show("certificate", certificate.code)}
                  ariaLabel={`Ver el Libre de Deuda de ${operation?.itemName ?? "tu cuenta"}`}
                />
              );
            })}
          </Panel>
        </Section>
      ) : null}

      <Section title="Pagos">
        {receipts.length === 0 ? (
          <EmptyState icon={ReceiptText} title="Todavía no tenés recibos">
            Cuando pagues tu primera cuota, el recibo aparece acá.
          </EmptyState>
        ) : (
          <Panel>
            {receipts.map(({ payment, operation }) => (
              <Row
                key={payment.id}
                onClick={() => ui.show("receipt", payment.id)}
                ariaLabel={`Ver recibo ${payment.receiptNumber}`}
                title={<Money cents={paymentTotal(payment)} currency={payment.currency} />}
                subtitle={
                  <>
                    <span className="first-letter:uppercase">{formatDayLong(isoToDayKey(payment.createdAt), { withYear: true, weekday: false })}</span>
                    <span className="block">{operation?.itemName}</span>
                  </>
                }
              />
            ))}
          </Panel>
        )}
      </Section>
    </>
  );
}
