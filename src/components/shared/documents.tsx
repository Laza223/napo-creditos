"use client";

import { MessageCircle, Printer, X } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import type * as React from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { brandDisplayName } from "@/config/brand";
import { describeAllocation, installmentLabel } from "@/lib/business-rules";
import { formatDni, formatPhone } from "@/lib/codes";
import { formatDateTime, formatDayLong, isoToDayKey } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { certificateMessage, openWhatsapp, receiptMessage, whatsappUrl } from "@/lib/whatsapp";
import { NapoLogo } from "@/components/shared/napo-logo";
import { useDemoData } from "@/store/demo-store";
import { customerById, fullName, outstandingAfterPayment, teamMember } from "@/store/selectors";
import type { PaymentMethod } from "@/types/domain";

export const METHOD_LABEL: Record<PaymentMethod, string> = {
  cash: "Efectivo",
  transfer_collector: "Transferencia al cobrador",
  transfer_owner: "Transferencia directa",
};

export function verifyUrl(code: string): string {
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  return `${origin}/verificar/${code}`;
}

/** Contenedor a pantalla completa para ver, imprimir y compartir un documento. */
function DocumentDialog({
  open,
  onOpenChange,
  title,
  children,
  onShare,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  children: React.ReactNode;
  onShare: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="flex h-[100dvh] max-h-[100dvh] w-full max-w-none flex-col gap-0 rounded-none bg-canvas p-0 sm:h-[92dvh] sm:max-w-[680px] sm:rounded-2xl"
      >
        <DialogTitle className="sr-only">{title}</DialogTitle>
        <div className="flex items-center justify-between border-b border-line bg-surface px-3 py-2" data-print-hide>
          <p className="pl-2 font-display text-[15px] font-semibold text-ink">{title}</p>
          <Button variant="ghost" size="icon" onClick={() => onOpenChange(false)} aria-label="Cerrar">
            <X className="size-5" />
          </Button>
        </div>
        <div className="flex-1 overflow-y-auto px-3 py-4 sm:px-6 sm:py-6">{children}</div>
        <div
          className="grid grid-cols-2 gap-2 border-t border-line bg-surface p-3 pb-[max(12px,env(safe-area-inset-bottom))]"
          data-print-hide
        >
          <Button variant="outline" size="lg" onClick={() => window.print()}>
            <Printer /> Imprimir / PDF
          </Button>
          <Button size="lg" onClick={onShare}>
            <MessageCircle /> Compartir
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Letterhead({ title, subtitle, right }: { title: string; subtitle?: string; right?: React.ReactNode }) {
  const data = useDemoData();
  return (
    <div className="flex items-center gap-4 bg-black px-5 py-5 text-white sm:px-8">
      <NapoLogo variant="monogram" className="size-12 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="font-display text-[15px] font-semibold tracking-[0.06em] whitespace-nowrap sm:text-lg sm:tracking-[0.12em]">{data.brand.brandName}</p>
        <p className="mt-0.5 hidden text-[11px] font-medium tracking-[0.2em] text-white/60 sm:block">
          {data.brand.tagline}
        </p>
      </div>
      <div className="text-right">
        <p className="text-[10px] font-semibold tracking-[0.18em] text-white/60">{title}</p>
        {subtitle ? <p className="num mt-0.5 font-display text-base font-semibold sm:text-lg">{subtitle}</p> : null}
        {right}
      </div>
    </div>
  );
}

function Row({ label, value, strong = false }: { label: string; value: React.ReactNode; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2">
      <span className="text-sm text-[#545454]">{label}</span>
      <span className={strong ? "num text-right font-semibold text-black" : "num text-right text-[#3c3c3c]"}>{value}</span>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Recibo
// ---------------------------------------------------------------------------

export function ReceiptSheet({ paymentId }: { paymentId: string }) {
  const data = useDemoData();
  const payment = data.payments.find((p) => p.id === paymentId);
  if (!payment) return null;
  const operation = data.operations.find((o) => o.id === payment.operationId);
  const customer = customerById(data, payment.customerId);
  const collector = teamMember(data, payment.collectedById);
  const allocations = data.allocations.filter((a) => a.paymentId === payment.id);
  const currency = payment.currency;
  const total = payment.amountCents + payment.lateFeeCents;
  const voided = payment.status === "voided";

  return (
    <article
      data-print-root
      className="relative mx-auto w-full max-w-[600px] overflow-hidden rounded-xl bg-white text-[#3c3c3c] shadow-lift"
    >
      <Letterhead title="RECIBO OFICIAL" subtitle={payment.receiptNumber} />
      <div className="px-5 py-6 sm:px-8">
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-xs font-semibold tracking-[0.12em] text-[#7a7a7a]">CLIENTE</p>
            <p className="mt-1 font-semibold text-black">{fullName(customer)}</p>
            <p className="num">DNI {customer ? formatDni(customer.dni) : "—"}</p>
          </div>
          <div className="text-right">
            <p className="text-xs font-semibold tracking-[0.12em] text-[#7a7a7a]">FECHA</p>
            <p className="num mt-1 text-black">{formatDateTime(payment.createdAt)}</p>
            <p>{data.brand.location}</p>
          </div>
        </div>

        <div className="mt-6 rounded-lg bg-[#f4f4f5] px-4 py-3">
          <p className="text-xs font-semibold tracking-[0.12em] text-[#7a7a7a]">CONCEPTO</p>
          <p className="mt-1 font-semibold text-black">{operation?.itemName}</p>
          <p className="text-sm">
            Operación {operation?.code}
            {operation?.itemIdentifier ? ` · ${operation.itemIdentifierLabel}: ${operation.itemIdentifier}` : ""}
          </p>
        </div>

        <div className="mt-5 divide-y divide-[#e4e4e5]">
          {allocations.map((allocation) => (
            <Row
              key={allocation.id}
              label={`Pago aplicado a ${installmentLabel(allocation.installmentNumber)}`}
              value={formatMoney(allocation.amountCents, currency)}
            />
          ))}
          {payment.lateFeeCents > 0 ? (
            <Row label="Recargo por atraso" value={formatMoney(payment.lateFeeCents, currency)} />
          ) : null}
          <div className="flex items-baseline justify-between gap-4 pt-3 pb-1">
            <span className="font-semibold text-black">Total recibido</span>
            <span className="num font-display text-2xl font-semibold text-black">{formatMoney(total, currency)}</span>
          </div>
        </div>

        <div className="mt-4 divide-y divide-[#e4e4e5] border-t border-[#e4e4e5]">
          <Row label="Medio de pago" value={METHOD_LABEL[payment.method]} />
          {payment.reference ? <Row label="Referencia" value={payment.reference} /> : null}
          <Row label="Cobrado por" value={collector ? `${collector.firstName} ${collector.lastName}`.trim() : "—"} />
          <Row label="Saldo pendiente" value={formatMoney(outstandingAfterPayment(data, payment), currency)} strong />
        </div>

        {payment.note ? <p className="mt-4 text-sm text-[#545454]">Nota: {payment.note}</p> : null}

        <p className="mt-8 border-t border-dashed border-[#bebebe] pt-4 text-center text-xs leading-relaxed text-[#7a7a7a]">
          ¡Gracias por su pago! · {brandDisplayName(data.brand.brandName)} · {data.brand.location} · WhatsApp{" "}
          {formatPhone(data.brand.whatsapp)}
        </p>
      </div>

      {voided ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="-rotate-12 rounded-lg border-4 border-[#b91c1c] px-6 py-2 text-center text-[#b91c1c]">
            <p className="font-display text-4xl font-bold tracking-[0.2em]">ANULADO</p>
            <p className="max-w-56 text-xs font-medium">{payment.voidReason}</p>
          </div>
        </div>
      ) : null}
    </article>
  );
}

export function ReceiptDialog({
  paymentId,
  onOpenChange,
}: {
  paymentId: string | null;
  onOpenChange: (open: boolean) => void;
}) {
  const data = useDemoData();
  const payment = paymentId ? data.payments.find((p) => p.id === paymentId) : undefined;
  return (
    <DocumentDialog
      open={Boolean(payment)}
      onOpenChange={onOpenChange}
      title={payment ? `Recibo ${payment.receiptNumber}` : "Recibo"}
      onShare={() => {
        if (!payment) return;
        const customer = customerById(data, payment.customerId);
        const operation = data.operations.find((o) => o.id === payment.operationId);
        const allocations = data.allocations
          .filter((a) => a.paymentId === payment.id)
          .map((a) => {
            const installment = data.installments.find((i) => i.id === a.installmentId);
            return {
              installmentNumber: a.installmentNumber,
              amountCents: a.amountCents,
              settles: installment ? installment.paidCents >= installment.amountCents : false,
              dueDate: installment?.dueDate ?? "",
            };
          });
        const outstanding = outstandingAfterPayment(data, payment);
        openWhatsapp(
          whatsappUrl(
            customer?.phone ?? null,
            receiptMessage({
              brand: data.brand,
              customerFirstName: customer?.firstName ?? "",
              receiptNumber: payment.receiptNumber,
              amountCents: payment.amountCents,
              lateFeeCents: payment.lateFeeCents,
              currency: payment.currency,
              itemName: operation?.itemName ?? "",
              appliedDescription: describeAllocation(allocations, payment.currency, isoToDayKey(payment.createdAt)),
              outstandingCents: outstanding,
              completed: outstanding === 0,
            }),
            data.brand,
          ),
        );
      }}
    >
      {payment ? <ReceiptSheet paymentId={payment.id} /> : null}
    </DocumentDialog>
  );
}

// ---------------------------------------------------------------------------
// Certificado de Libre de Deuda
// ---------------------------------------------------------------------------

export function CertificateSheet({ code }: { code: string }) {
  const data = useDemoData();
  const certificate = data.certificates.find((c) => c.code === code);
  if (!certificate) return null;
  const operation = data.operations.find((o) => o.id === certificate.operationId);
  const customer = customerById(data, certificate.customerId);
  const issuedDay = isoToDayKey(certificate.issuedAt);
  const revoked = certificate.status === "revoked";
  const url = verifyUrl(certificate.code);

  return (
    <article
      data-print-root
      className="relative mx-auto w-full max-w-[600px] overflow-hidden rounded-xl bg-white text-[#3c3c3c] shadow-lift"
    >
      <div className="flex flex-col items-center bg-black px-6 pt-8 pb-7 text-center text-white">
        <NapoLogo
          variant="full"
          brandName={data.brand.brandName}
          tagline={data.brand.tagline}
          slogan={data.brand.slogan}
          className="size-32 sm:size-36"
        />
        <p className="mt-5 font-display text-lg font-semibold tracking-[0.16em] sm:text-xl">CERTIFICADO DE LIBRE DEUDA</p>
        <p className="mt-1 text-[11px] font-medium tracking-[0.22em] text-white/60">DOCUMENTO OFICIAL · VERIFICABLE</p>
      </div>

      <div className="px-6 py-7 sm:px-10">
        <p className="text-[15px] leading-[1.75] text-[#3c3c3c]">
          Por medio del presente, <strong className="text-black">{brandDisplayName(data.brand.brandName)}</strong>{" "}
          certifica que <strong className="text-black">{fullName(customer)}</strong>, DNI{" "}
          <strong className="num text-black">{customer ? formatDni(customer.dni) : "—"}</strong>, canceló en su
          totalidad la operación <strong className="num text-black">{operation?.code}</strong> correspondiente a{" "}
          <strong className="text-black">{operation?.itemName}</strong>
          {operation?.itemIdentifier ? (
            <>
              {" "}
              ({operation.itemIdentifierLabel}: <span className="num">{operation.itemIdentifier}</span>)
            </>
          ) : null}
          , y que no registra deuda pendiente por ese concepto a la fecha de emisión.
        </p>

        <div className="mt-6 grid gap-1 text-sm">
          <p>
            <span className="text-[#7a7a7a]">Total abonado: </span>
            <span className="num font-semibold text-black">
              {operation ? formatMoney(operation.totalCents, operation.currency) : "—"}
            </span>
          </p>
          <p>
            <span className="text-[#7a7a7a]">Fecha de emisión: </span>
            <span className="text-black">
              {formatDayLong(issuedDay, { withYear: true, weekday: false })}, {data.brand.location}
            </span>
          </p>
        </div>

        <div className="mt-7 flex justify-center">
          <div
            className={
              revoked
                ? "-rotate-3 rounded-xl border-[3px] border-[#b91c1c] px-5 py-3 text-center text-[#b91c1c]"
                : "-rotate-3 rounded-xl border-[3px] border-[#047857] px-5 py-3 text-center text-[#047857]"
            }
          >
            <p className="font-display text-base font-bold tracking-[0.14em] sm:text-lg">
              {revoked ? "CERTIFICADO ANULADO" : "CANCELADO EN SU TOTALIDAD"}
            </p>
            <p className="text-xs font-semibold tracking-[0.3em]">{revoked ? "SIN VALIDEZ" : "— SIN DEUDA —"}</p>
          </div>
        </div>

        <div className="mt-8 flex items-center gap-5 rounded-xl border border-[#e4e4e5] p-4">
          <QRCodeSVG value={url} size={104} level="M" marginSize={0} className="shrink-0" title="Código QR de verificación" />
          <div className="min-w-0">
            <p className="text-xs font-semibold tracking-[0.12em] text-[#7a7a7a]">CÓDIGO DE VERIFICACIÓN</p>
            <p className="num mt-1 font-display text-xl font-semibold tracking-[0.08em] text-black">{certificate.code}</p>
            <p className="mt-1.5 text-xs leading-relaxed text-[#545454]">
              Escaneá el QR o entrá a <span className="break-all">{url.replace(/^https?:\/\//, "")}</span> para comprobar
              que este certificado es auténtico.
            </p>
          </div>
        </div>
        {revoked && certificate.revokeReason ? (
          <p className="mt-4 rounded-lg bg-[#fdecec] px-4 py-3 text-sm text-[#b91c1c]">{certificate.revokeReason}</p>
        ) : null}
      </div>
    </article>
  );
}

export function CertificateDialog({
  code,
  onOpenChange,
}: {
  code: string | null;
  onOpenChange: (open: boolean) => void;
}) {
  const data = useDemoData();
  const certificate = code ? data.certificates.find((c) => c.code === code) : undefined;
  return (
    <DocumentDialog
      open={Boolean(certificate)}
      onOpenChange={onOpenChange}
      title="Certificado de Libre de Deuda"
      onShare={() => {
        if (!certificate) return;
        const customer = customerById(data, certificate.customerId);
        const operation = data.operations.find((o) => o.id === certificate.operationId);
        openWhatsapp(
          whatsappUrl(
            customer?.phone ?? null,
            certificateMessage({
              brand: data.brand,
              customerFirstName: customer?.firstName ?? "",
              itemName: operation?.itemName ?? "",
              code: certificate.code,
              verifyUrl: verifyUrl(certificate.code),
              issuedDay: isoToDayKey(certificate.issuedAt),
            }),
            data.brand,
          ),
        );
      }}
    >
      {certificate ? <CertificateSheet code={certificate.code} /> : null}
    </DocumentDialog>
  );
}
