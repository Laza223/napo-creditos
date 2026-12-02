"use client";

import { usePathname } from "next/navigation";
import type * as React from "react";
import { useEffect } from "react";
import { NapoLogo } from "@/components/brand/napo-logo";
import { DemoBar } from "@/components/shell/demo-bar";
import { GlobalSheets } from "@/components/shell/global-sheets";
import { Toaster } from "@/components/ui/sonner";
import { portalFor, themeFor } from "@/lib/theme";
import { useDemoStore, useHydrated } from "@/store/demo-store";
import { usePrefs } from "@/store/prefs-store";

/** Deja en <html> el tema, el portal y el tamaño de letra que corresponden a la pantalla actual. */
function ThemeSync() {
  const pathname = usePathname();
  const sunMode = usePrefs((s) => s.sunMode);
  const textScale = usePrefs((s) => s.textScale);
  useEffect(() => {
    const theme = themeFor(pathname, sunMode);
    const root = document.documentElement;
    root.setAttribute("data-theme", theme);
    root.setAttribute("data-portal", portalFor(pathname));
    root.setAttribute("data-text", textScale);
  }, [pathname, sunMode, textScale]);
  return null;
}

/** Mientras se leen los datos guardados en el celular: el logo, quieto. Nunca una pantalla en blanco. */
function Splash() {
  return (
    <div className="grid min-h-dvh place-items-center" role="status" aria-label="Abriendo la app">
      <NapoLogo variant="monogram" className="size-20 animate-pulse" />
    </div>
  );
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  const hydrated = useHydrated();
  useEffect(() => {
    void usePrefs.persist.rehydrate();
    void useDemoStore.persist.rehydrate();
  }, []);

  return (
    <>
      <ThemeSync />
      <DemoBar />
      <div className="pt-[calc(3rem+env(safe-area-inset-top))]">{hydrated ? children : <Splash />}</div>
      {hydrated ? <GlobalSheets /> : null}
      <Toaster />
    </>
  );
}
