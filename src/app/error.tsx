"use client";

import { TriangleAlert } from "lucide-react";
import { EmptyState } from "@/components/shared/bits";
import { Button } from "@/components/ui/button";

export default function ErrorScreen({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto w-full max-w-lg px-4 pt-10">
      <EmptyState
        icon={TriangleAlert}
        title="Algo falló en esta pantalla"
        action={<Button onClick={reset}>Probar de nuevo</Button>}
      >
        Tus datos no se perdieron. Si sigue pasando, cerrá la app y volvé a abrirla.
      </EmptyState>
    </main>
  );
}
