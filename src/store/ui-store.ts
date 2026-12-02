"use client";

import { create } from "zustand";

/**
 * Hojas abiertas (no se persiste). Cada acción de la app vive en una hoja inferior que se puede
 * abrir desde cualquier pantalla: cobrar, ver un recibo, rendir caja, vender…
 */
export interface UiSheets {
  /** Cobro: id de la operación. */
  payment: string | null;
  /** Recibo: id del pago. */
  receipt: string | null;
  /** Certificado de Libre de Deuda: código. */
  certificate: string | null;
  sale: { productId?: string; customerId?: string } | null;
  loan: { customerId?: string } | null;
  customerForm: boolean;
  /** Rendir caja: id del cobrador. */
  handover: string | null;
  /** Anular pago: id del pago. */
  voidPayment: string | null;
  /** Buscador "¿A quién le cobrás?". */
  collect: boolean;
  /** Menú "Nueva" del dueño. */
  newMenu: boolean;
  /** Alta o edición de producto (`id: null` = nuevo). */
  product: { id: string | null } | null;
  demoMenu: boolean;
  install: boolean;
}

const CLOSED: UiSheets = {
  payment: null,
  receipt: null,
  certificate: null,
  sale: null,
  loan: null,
  customerForm: false,
  handover: null,
  voidPayment: null,
  collect: false,
  newMenu: false,
  product: null,
  demoMenu: false,
  install: false,
};

interface UiState extends UiSheets {
  show: <K extends keyof UiSheets>(key: K, value: NonNullable<UiSheets[K]>) => void;
  hide: (key: keyof UiSheets) => void;
  hideAll: () => void;
}

export const useUi = create<UiState>()((set) => ({
  ...CLOSED,
  show: (key, value) => set({ [key]: value } as Partial<UiSheets>),
  hide: (key) => set({ [key]: CLOSED[key] } as Partial<UiSheets>),
  hideAll: () => set(CLOSED),
}));

export const ui = {
  show: <K extends keyof UiSheets>(key: K, value: NonNullable<UiSheets[K]>) => useUi.getState().show(key, value),
  hide: (key: keyof UiSheets) => useUi.getState().hide(key),
  hideAll: () => useUi.getState().hideAll(),
};
