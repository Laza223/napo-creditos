"use client";

import { create } from "zustand";

/** Estado de UI global (no se persiste): drawers y documentos abiertos desde cualquier pantalla. */
interface UiState {
  paymentOperationId: string | null;
  receiptPaymentId: string | null;
  certificateCode: string | null;
  saleDraft: { productId?: string; customerId?: string } | null;
  loanDraft: { customerId?: string } | null;
  customerFormOpen: boolean;
  openPayment: (operationId: string) => void;
  closePayment: () => void;
  openReceipt: (paymentId: string) => void;
  closeReceipt: () => void;
  openCertificate: (code: string) => void;
  closeCertificate: () => void;
  openSale: (draft?: { productId?: string; customerId?: string }) => void;
  closeSale: () => void;
  openLoan: (draft?: { customerId?: string }) => void;
  closeLoan: () => void;
  openCustomerForm: () => void;
  closeCustomerForm: () => void;
}

export const useUi = create<UiState>()((set) => ({
  paymentOperationId: null,
  receiptPaymentId: null,
  certificateCode: null,
  saleDraft: null,
  loanDraft: null,
  customerFormOpen: false,
  openPayment: (operationId) => set({ paymentOperationId: operationId }),
  closePayment: () => set({ paymentOperationId: null }),
  openReceipt: (paymentId) => set({ receiptPaymentId: paymentId }),
  closeReceipt: () => set({ receiptPaymentId: null }),
  openCertificate: (code) => set({ certificateCode: code }),
  closeCertificate: () => set({ certificateCode: null }),
  openSale: (draft = {}) => set({ saleDraft: draft }),
  closeSale: () => set({ saleDraft: null }),
  openLoan: (draft = {}) => set({ loanDraft: draft }),
  closeLoan: () => set({ loanDraft: null }),
  openCustomerForm: () => set({ customerFormOpen: true }),
  closeCustomerForm: () => set({ customerFormOpen: false }),
}));
