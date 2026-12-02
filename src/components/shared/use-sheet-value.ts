"use client";

import { useState } from "react";

/**
 * Para hojas que se abren con un valor (el id de una operación, de un pago…).
 * Mantiene el último valor mientras la hoja se cierra, para que el contenido no desaparezca
 * en medio de la animación, y cambia `session` en cada apertura para arrancar con el formulario limpio.
 */
export function useSheetValue<T>(value: T | null | false): { open: boolean; value: T | null; session: number } {
  const current = value === false || value === null ? null : value;
  const [state, setState] = useState<{ latched: T | null; session: number; wasOpen: boolean }>({
    latched: current,
    session: 0,
    wasOpen: current !== null,
  });
  const open = current !== null;
  if (open !== state.wasOpen || (open && current !== state.latched)) {
    setState({
      latched: open ? current : state.latched,
      session: open && !state.wasOpen ? state.session + 1 : state.session,
      wasOpen: open,
    });
  }
  return { open, value: open ? current : state.latched, session: state.session };
}
