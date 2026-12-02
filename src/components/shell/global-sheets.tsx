"use client";

import { CustomerFormSheet, ProductSheet } from "@/components/flows/catalog-sheets";
import { CertificateSheet, ReceiptSheet } from "@/components/flows/document-sheets";
import { LoanSheet, SaleSheet } from "@/components/flows/operation-sheets";
import { CollectSheet, HandoverSheet, NewMenuSheet, VoidPaymentSheet } from "@/components/flows/owner-sheets";
import { PaymentSheet } from "@/components/flows/payment-sheet";
import { DemoMenuSheet, InstallSheet } from "@/components/shell/demo-bar";

/** Todas las hojas de acción de la app, montadas una sola vez: se abren desde cualquier pantalla con `ui.show(...)`. */
export function GlobalSheets() {
  return (
    <>
      <CollectSheet />
      <NewMenuSheet />
      <PaymentSheet />
      <HandoverSheet />
      <SaleSheet />
      <LoanSheet />
      <CustomerFormSheet />
      <ProductSheet />
      <ReceiptSheet />
      <CertificateSheet />
      <VoidPaymentSheet />
      <DemoMenuSheet />
      <InstallSheet />
    </>
  );
}
