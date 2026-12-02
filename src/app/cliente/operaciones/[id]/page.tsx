"use client";

import { ArrowLeft, FileQuestion } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { EmptyState, Section } from "@/components/shared/bits";
import { CertificateNotice, InstallmentList, OperationRing, PaymentList } from "@/components/views/operation-views";
import { formatMoney } from "@/lib/money";
import { useCurrentCustomer, useDemoData, useToday } from "@/store/demo-store";
import { operationRow } from "@/store/selectors";

function BackHome() {
  return (
    <Link href="/cliente" className="-ml-2 inline-flex h-12 items-center gap-2 rounded-xl px-2 text-base font-semibold text-fg hover:bg-field">
      <ArrowLeft className="size-6" aria-hidden />
      Volver al inicio
    </Link>
  );
}

export default function CustomerOperationPage() {
  const { id } = useParams<{ id: string }>();
  const data = useDemoData();
  const today = useToday();
  const customer = useCurrentCustomer();
  // Un cliente solo puede abrir sus propias operaciones.
  const operation = data.operations.find(
    (o) => o.id === id && o.customerId === customer?.id && (o.status === "active" || o.status === "completed"),
  );

  if (!operation) {
    return (
      <>
        <BackHome />
        <EmptyState icon={FileQuestion} title="No encontramos esa compra" className="mt-3">
          Volvé al inicio y tocá la compra que querés ver.
        </EmptyState>
      </>
    );
  }

  const row = operationRow(data, operation, today);
  const { summary } = row;

  return (
    <>
      <BackHome />
      <h1 className="mt-2 text-2xl leading-tight font-semibold text-fg">{operation.itemName}</h1>

      <div className="mt-4 flex items-center gap-4 rounded-2xl border border-hairline bg-surface p-5 shadow-card">
        <OperationRing row={row} size={112} />
        <div className="min-w-0">
          <p className="text-lg leading-snug font-semibold text-fg">
            Pagaste {summary.paidCount} de {summary.totalCount} cuotas
          </p>
          <p className="mt-1 text-base leading-snug text-fg-muted">
            {summary.outstandingCents > 0
              ? `Te falta pagar ${formatMoney(summary.outstandingCents, operation.currency)}`
              : "Terminaste de pagar. Es tuyo."}
          </p>
        </div>
      </div>

      <div className="mt-3">
        <CertificateNotice operationId={operation.id} voice="customer" />
      </div>

      <Section title="Tus cuotas">
        <InstallmentList row={row} voice="customer" />
      </Section>

      <Section title="Tus recibos de esta compra">
        <PaymentList operationId={operation.id} voice="customer" />
      </Section>
    </>
  );
}
