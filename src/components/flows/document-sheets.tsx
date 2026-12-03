"use client";

import { Award, Ban, MessageCircle, Printer } from "lucide-react";
import { CertificateDocument, PrintCopy, ReceiptDocument } from "@/components/documents/documents";
import { CopyButton, Notice } from "@/components/shared/bits";
import { BottomSheet } from "@/components/shared/sheet";
import { useSheetValue } from "@/components/shared/use-sheet-value";
import { Button } from "@/components/ui/button";
import { absoluteUrl, verifyPath } from "@/lib/browser";
import { isoToDayKey } from "@/lib/dates";
import { certificateMessage, openWhatsapp, receiptMessage, whatsappUrl } from "@/lib/whatsapp";
import { useBrand, useDemoData, useSession } from "@/store/demo-store";
import { certificateByCode, receiptView } from "@/store/selectors";
import { ui, useUi } from "@/store/ui-store";

function capitalize(text: string): string {
  return text.charAt(0).toLocaleUpperCase("es-AR") + text.slice(1);
}

/** El recibo de un pago, con sus salidas: WhatsApp, imprimir y (solo el dueño) anular. */
export function ReceiptSheet() {
  const { open, value: paymentId } = useSheetValue(useUi((s) => s.receipt));
  const data = useDemoData();
  const brand = useBrand();
  const session = useSession();
  const view = paymentId ? receiptView(data, paymentId) : null;
  const close = () => ui.hide("receipt");
  const isCustomer = session?.role === "customer";
  const isOwner = session?.role === "owner";

  if (!view || !view.customer || !view.operation) {
    return (
      <BottomSheet open={open} onOpenChange={(next) => !next && close()} title="Recibo">
        <Notice tone="danger">No encontramos ese recibo. Puede que la demo se haya reiniciado.</Notice>
      </BottomSheet>
    );
  }

  const { payment, customer, operation } = view;
  const voided = payment.status === "voided";
  const send = () =>
    openWhatsapp(
      whatsappUrl(
        // El cliente lo reenvía a quien quiera; el equipo se lo manda al cliente.
        isCustomer ? null : customer.phone,
        receiptMessage({
          brand,
          customerFirstName: customer.firstName,
          receiptNumber: payment.receiptNumber,
          amountCents: payment.amountCents,
          lateFeeCents: payment.lateFeeCents,
          currency: payment.currency,
          itemName: operation.itemName,
          appliedDescription: capitalize(view.description),
          outstandingCents: view.outstandingAfterCents,
          completed: view.completed,
          certificateCode: view.certificate?.code,
          verifyUrl: view.certificate ? absoluteUrl(verifyPath(view.certificate.code)) : null,
        }),
        isCustomer ? undefined : brand,
      ),
    );

  return (
    <BottomSheet
      open={open}
      onOpenChange={(next) => !next && close()}
      title={`Recibo ${payment.receiptNumber}`}
      tall
      footer={
        <div className="flex flex-col gap-2">
          {voided ? null : (
            <Button variant="whatsapp" size="lg" block onClick={send}>
              <MessageCircle aria-hidden />
              {isCustomer ? "Mandar por WhatsApp" : `Mandar a ${customer.firstName} por WhatsApp`}
            </Button>
          )}
          <Button variant="secondary" block onClick={() => window.print()}>
            <Printer aria-hidden />
            Imprimir o guardar como PDF
          </Button>
        </div>
      }
    >
      <ReceiptDocument view={view} brand={brand} />
      {open ? (
        <PrintCopy>
          <ReceiptDocument view={view} brand={brand} />
        </PrintCopy>
      ) : null}

      {!voided && view.certificate ? (
        <Button
          variant="secondary"
          block
          className="mt-4"
          onClick={() => {
            close();
            if (view.certificate) ui.show("certificate", view.certificate.code);
          }}
        >
          <Award aria-hidden />
          Ver el Libre de Deuda
        </Button>
      ) : null}

      {isOwner && !voided ? (
        <Button
          variant="danger"
          block
          className="mt-3"
          onClick={() => {
            close();
            ui.show("voidPayment", payment.id);
          }}
        >
          <Ban aria-hidden />
          Anular este pago
        </Button>
      ) : null}
    </BottomSheet>
  );
}

/** El Certificado de Libre de Deuda, con QR real y link de verificación para compartir. */
export function CertificateSheet() {
  const { open, value: code } = useSheetValue(useUi((s) => s.certificate));
  const data = useDemoData();
  const brand = useBrand();
  const session = useSession();
  const view = code ? certificateByCode(data, code) : null;
  const close = () => ui.hide("certificate");
  const isCustomer = session?.role === "customer";

  if (!view || !view.customer || !view.operation) {
    return (
      <BottomSheet open={open} onOpenChange={(next) => !next && close()} title="Libre de Deuda">
        <Notice tone="danger">No encontramos ese certificado. Puede que la demo se haya reiniciado.</Notice>
      </BottomSheet>
    );
  }

  const { certificate, customer, operation } = view;
  const url = absoluteUrl(verifyPath(certificate.code));
  const revoked = certificate.status === "revoked";

  return (
    <BottomSheet
      open={open}
      onOpenChange={(next) => !next && close()}
      title="Libre de Deuda"
      tall
      footer={
        <div className="flex flex-col gap-2">
          {revoked ? null : (
            <Button variant="whatsapp"
              size="lg"
              block
              onClick={() =>
                openWhatsapp(
                  whatsappUrl(
                    isCustomer ? null : customer.phone,
                    certificateMessage({
                      brand,
                      customerFirstName: customer.firstName,
                      itemName: operation.itemName,
                      code: certificate.code,
                      verifyUrl: url,
                      issuedDay: isoToDayKey(certificate.issuedAt),
                    }),
                    isCustomer ? undefined : brand,
                  ),
                )
              }
            >
              <MessageCircle aria-hidden />
              {isCustomer ? "Mandar por WhatsApp" : `Mandar a ${customer.firstName} por WhatsApp`}
            </Button>
          )}
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" block onClick={() => window.print()}>
              <Printer aria-hidden />
              Imprimir
            </Button>
            <CopyButton variant="secondary" block text={url} copiedLabel="Link copiado">
              Copiar link
            </CopyButton>
          </div>
        </div>
      }
    >
      <CertificateDocument view={view} brand={brand} />
      {open ? (
        <PrintCopy>
          <CertificateDocument view={view} brand={brand} />
        </PrintCopy>
      ) : null}
    </BottomSheet>
  );
}
