"use client";

import { Ban, Check } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import type * as React from "react";
import { useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { NapoLogo } from "@/components/brand/napo-logo";
import { Ring } from "@/components/brand/ring";
import { Money } from "@/components/money/money";
import { installmentLabel } from "@/lib/business-rules";
import { absoluteUrl, verifyPath } from "@/lib/browser";
import { formatDni } from "@/lib/codes";
import { formatDateTime, formatDayLong, isoToDayKey } from "@/lib/dates";
import { METHOD_LABEL } from "@/lib/labels";
import { cn } from "@/lib/utils";
import { fullName, type CertificateView, type ReceiptView } from "@/store/selectors";
import type { BrandSettings } from "@/types/domain";

/** Hoja de papel con la cabecera negra de la marca. Siempre en tema papel, se abra desde donde se abra. */
function Paper({
  brand,
  kind,
  children,
  className,
}: {
  brand: BrandSettings;
  kind: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <article
      data-theme="papel"
      className={cn("overflow-hidden rounded-2xl border border-hairline bg-surface text-fg shadow-card", className)}
    >
      <header className="flex items-center gap-3 bg-black px-5 py-4 text-white">
        <NapoLogo variant="monogram" className="size-11 shrink-0" aria-hidden />
        <div className="min-w-0">
          <p className="font-display text-[1.0625rem] leading-tight font-semibold tracking-[0.05em]">{brand.brandName}</p>
          <p className="mt-0.5 text-[0.8125rem] leading-tight text-white/75">{brand.location}</p>
        </div>
      </header>
      <div className="px-5 pt-5 pb-6">
        <h2 className="font-display text-[1.375rem] leading-[1.15] font-bold text-fg">{kind}</h2>
        {children}
      </div>
    </article>
  );
}

function Line({
  label,
  children,
  strong = false,
  wrap = false,
}: {
  label: React.ReactNode;
  children: React.ReactNode;
  strong?: boolean;
  /** Para valores largos (producto, forma de pago): el valor baja de renglón y la etiqueta queda entera. */
  wrap?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2">
      <dt className={cn(wrap ? "shrink-0" : "min-w-0", "text-[0.9375rem]", strong ? "font-semibold text-fg" : "text-fg-muted")}>{label}</dt>
      <dd className={cn(wrap ? "min-w-0 wrap-anywhere" : "shrink-0", "text-right text-[0.9375rem] text-fg", strong ? "font-bold" : "font-semibold")}>{children}</dd>
    </div>
  );
}

/** Recibo oficial de un pago: a qué cuotas fue la plata, el recargo en renglón aparte y el saldo que quedó. */
export function ReceiptDocument({ view, brand }: { view: ReceiptView; brand: BrandSettings }) {
  const { payment, operation, customer, collector } = view;
  const voided = payment.status === "voided";
  return (
    <Paper brand={brand} kind="Recibo de pago">
      <p className="mt-1.5 font-mono text-xl font-semibold text-fg">{payment.receiptNumber}</p>
      <p className="mt-0.5 text-[0.9375rem] text-fg-muted">{formatDateTime(payment.createdAt)} h</p>

      {voided ? (
        <div className="mt-4 flex gap-3 rounded-xl border border-danger/40 bg-danger-tint p-3.5 text-danger-text">
          <Ban className="mt-0.5 size-5 shrink-0" aria-hidden />
          <div className="min-w-0 text-[0.9375rem] leading-snug">
            <p className="font-bold">Recibo anulado</p>
            <p>
              Este pago no cuenta. Motivo: {payment.voidReason ?? "sin motivo cargado"}
              {payment.voidedAt ? ` (${formatDateTime(payment.voidedAt)} h)` : ""}.
            </p>
          </div>
        </div>
      ) : null}

      <dl className="mt-4 border-t border-hairline pt-2">
        <Line label="Recibimos de">{fullName(customer)}</Line>
        <Line label="DNI">
          <span className="num">{customer ? formatDni(customer.dni) : "—"}</span>
        </Line>
        <Line label="Por" wrap>
          {operation?.itemName ?? "—"}
          {operation ? <span className="ml-1.5 inline-block font-mono text-[0.8125rem] font-normal whitespace-nowrap text-fg-muted">{operation.code}</span> : null}
        </Line>
      </dl>

      <dl className={cn("mt-2 border-t border-hairline pt-2", voided && "opacity-60")}>
        {view.lines.map((line) => (
          <Line
            key={line.installmentNumber}
            label={
              <>
                {installmentLabel(line.installmentNumber)}
                <span className="ml-1.5 text-[0.8125rem] text-fg-subtle">{line.settled ? "completa" : "una parte"}</span>
              </>
            }
          >
            <Money cents={line.amountCents} currency={payment.currency} />
          </Line>
        ))}
        {payment.lateFeeCents > 0 ? (
          <Line label="Recargo por atraso">
            <Money cents={payment.lateFeeCents} currency={payment.currency} />
          </Line>
        ) : null}
        {view.forgivenCents > 0 ? (
          <Line label="Recargo perdonado">
            <span className="font-normal text-fg-muted">
              no se cobró <Money cents={view.forgivenCents} currency={payment.currency} />
            </span>
          </Line>
        ) : null}
      </dl>

      <div className={cn("mt-2 flex items-baseline justify-between gap-4 border-t-2 border-ink pt-3", voided && "opacity-60")}>
        <span className="text-base font-bold text-fg">Total recibido</span>
        <Money
          cents={view.totalCents}
          currency={payment.currency}
          className={cn("text-[1.75rem] leading-none font-bold text-fg", voided && "line-through")}
        />
      </div>

      <dl className="mt-4 border-t border-hairline pt-2">
        <Line label="Forma de pago" wrap>{METHOD_LABEL[payment.method]}</Line>
        {payment.reference ? (
          <Line label="Nº de comprobante" wrap>
            <span className="font-mono">{payment.reference}</span>
          </Line>
        ) : null}
        <Line label="Cobró">{fullName(collector)}</Line>
        {!voided ? (
          view.completed ? (
            <Line label="Saldo" strong>
              Terminaste de pagar
            </Line>
          ) : (
            <Line label="Te queda por pagar" strong>
              <Money cents={view.outstandingAfterCents} currency={payment.currency} />
            </Line>
          )
        ) : null}
        {!voided && view.certificate ? (
          <Line label="Libre de Deuda">
            <span className="font-mono">{view.certificate.code}</span>
          </Line>
        ) : null}
      </dl>

      <p className="mt-5 text-[0.8125rem] leading-snug text-fg-muted">
        Comprobante de pago de {brand.brandName}. No es una factura.
      </p>
    </Paper>
  );
}

/** Certificado de Libre de Deuda: el aro del logo, cerrado, es el sello. Lleva código y QR verificables. */
export function CertificateDocument({ view, brand }: { view: CertificateView; brand: BrandSettings }) {
  const { certificate, operation, customer } = view;
  const revoked = certificate.status === "revoked";
  const url = absoluteUrl(verifyPath(certificate.code));
  return (
    <Paper brand={brand} kind="Certificado de Libre de Deuda">

      {revoked ? (
        <div className="mt-4 flex gap-3 rounded-xl border border-danger/40 bg-danger-tint p-3.5 text-danger-text">
          <Ban className="mt-0.5 size-5 shrink-0" aria-hidden />
          <div className="min-w-0 text-[0.9375rem] leading-snug">
            <p className="font-bold">Certificado anulado</p>
            <p>
              Ya no es válido{certificate.revokedAt ? ` desde el ${formatDateTime(certificate.revokedAt)} h` : ""}.
              {" "}Consultá con {brand.brandName}.
            </p>
          </div>
        </div>
      ) : null}

      <p className={cn("mt-4 text-base leading-relaxed text-fg", revoked && "opacity-60")}>
        {brand.brandName} deja constancia de que <strong>{fullName(customer)}</strong>, DNI{" "}
        <strong className="num">{customer ? formatDni(customer.dni) : "—"}</strong>, terminó de pagar{" "}
        <strong>{operation?.itemName ?? "su crédito"}</strong> y ya no debe nada.
      </p>

      <dl className={cn("mt-4 border-t border-hairline pt-2", revoked && "opacity-60")}>
        {operation?.itemIdentifier ? (
          <Line label={operation.itemIdentifierLabel ?? "Dato"}>
            <span className="font-mono">{operation.itemIdentifier}</span>
          </Line>
        ) : null}
        <Line label="Código de crédito">
          <span className="font-mono">{operation?.code ?? "—"}</span>
        </Line>
        {operation ? (
          <Line label="Total pagado">
            <Money cents={operation.totalCents} currency={operation.currency} />
          </Line>
        ) : null}
        <Line label="Terminó de pagar el">
          {formatDayLong(isoToDayKey(certificate.issuedAt), { withYear: true, weekday: false })}
        </Line>
      </dl>

      <div className="mt-5 flex flex-col items-center rounded-xl border border-hairline p-4 text-center">
        <div className="rounded-lg bg-white p-1.5">
          <QRCodeSVG value={url} size={132} level="M" marginSize={0} title="Código QR para comprobar el certificado" />
        </div>
        <p className="mt-3 text-[0.8125rem] text-fg-muted">Código para comprobar</p>
        <p className="mt-0.5 font-mono text-[1.25rem] leading-tight font-bold whitespace-nowrap text-fg">{certificate.code}</p>
        <p className="mt-2 max-w-[16rem] text-[0.8125rem] leading-snug text-fg-muted">
          Escaneá el QR con la cámara del celular para comprobar que es real.
        </p>
      </div>

      <div className="mt-5 flex items-center gap-3">
        {revoked ? (
          <span className="grid size-16 shrink-0 place-items-center rounded-full border-[5px] border-danger text-danger">
            <Ban className="size-7" strokeWidth={2.5} aria-hidden />
          </span>
        ) : (
          <Ring
            total={operation?.installmentsCount ?? 1}
            paid={operation?.installmentsCount ?? 1}
            size={64}
            stroke={5}
            className="animate-stamp"
            label="Todas las cuotas pagas"
          >
            <Check className="size-7 text-ink" strokeWidth={2.75} aria-hidden />
          </Ring>
        )}
        <p className="min-w-0 text-[0.9375rem] leading-snug text-fg-muted">
          {revoked
            ? `Este certificado fue anulado y ya no tiene validez. Consultá con ${brand.brandName}.`
            : `${operation?.installmentsCount ?? ""} de ${operation?.installmentsCount ?? ""} cuotas pagas. Emitido por ${brand.brandName}, ${brand.location}.`}
        </p>
      </div>
    </Paper>
  );
}

/**
 * Copia del documento que solo existe para imprimir o guardar como PDF: va directo en <body>,
 * fuera de la hoja inferior, para que salga entero y sin el resto de la pantalla.
 */
export function PrintCopy({ children }: { children: React.ReactNode }) {
  // Solo en el navegador: en el servidor no hay <body> donde colgar la copia.
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  if (!mounted) return null;
  return createPortal(
    <div className="print-only" data-theme="papel" aria-hidden>
      {children}
    </div>,
    document.body,
  );
}
