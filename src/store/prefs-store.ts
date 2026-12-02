"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { PREFS_STORAGE_KEY, type TextScale } from "@/lib/theme";

/** Preferencias de este celular (no son datos de negocio): tamaño de letra, aviso de instalación. */
interface PrefsState {
  /** Cliente: letra más grande. */
  textScale: TextScale;
  installDismissed: boolean;
  toggleTextScale: () => void;
  dismissInstall: () => void;
}

export const usePrefs = create<PrefsState>()(
  persist(
    (set) => ({
      textScale: "normal",
      installDismissed: false,
      toggleTextScale: () => set((s) => ({ textScale: s.textScale === "grande" ? "normal" : "grande" })),
      dismissInstall: () => set({ installDismissed: true }),
    }),
    {
      name: PREFS_STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      partialize: (s) => ({ textScale: s.textScale, installDismissed: s.installDismissed }),
    },
  ),
);
