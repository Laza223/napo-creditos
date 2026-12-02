"use client";

import { useEffect } from "react";
import type * as React from "react";
import { NapoLogo } from "@/components/shared/napo-logo";
import { useDemoStore, useHydrated } from "@/store/demo-store";

/** Carga los datos guardados en el celular antes de mostrar la app (evita parpadeos). */
export function HydrationGate({ children }: { children: React.ReactNode }) {
  const hydrated = useHydrated();

  useEffect(() => {
    void useDemoStore.persist.rehydrate();
  }, []);

  if (!hydrated) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-canvas" aria-busy="true">
        <NapoLogo variant="monogram" className="size-20 animate-pulse" title="Cargando" />
      </div>
    );
  }
  return <>{children}</>;
}
