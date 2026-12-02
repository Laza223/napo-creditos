"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { PREFS_STORAGE_KEY, type TextScale } from "@/lib/theme";

/** Preferencias de este celular (no son datos de negocio): modo sol, tamaño de letra, aviso de instalación. */
interface PrefsState {
  /** Vendedor: pantalla clara de alto contraste para usar al sol. */
  sunMode: boolean;
  /** Cliente: letra más grande. */
  textScale: TextScale;
  installDismissed: boolean;
  toggleSunMode: () => void;
  toggleTextScale: () => void;
  dismissInstall: () => void;
}

export const usePrefs = create<PrefsState>()(
  persist(
    (set) => ({
      sunMode: false,
      textScale: "normal",
      installDismissed: false,
      toggleSunMode: () => set((s) => ({ sunMode: !s.sunMode })),
      toggleTextScale: () => set((s) => ({ textScale: s.textScale === "grande" ? "normal" : "grande" })),
      dismissInstall: () => set({ installDismissed: true }),
    }),
    {
      name: PREFS_STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      partialize: (s) => ({ sunMode: s.sunMode, textScale: s.textScale, installDismissed: s.installDismissed }),
    },
  ),
);
