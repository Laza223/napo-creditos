"use client";

import { Compass } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/shared/bits";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto w-full max-w-lg px-4 pt-10">
      <EmptyState
        icon={Compass}
        title="Esa pantalla no existe"
        action={
          <Button asChild>
            <Link href="/">Volver al inicio</Link>
          </Button>
        }
      >
        Puede que el link esté mal escrito o que la pantalla se haya movido.
      </EmptyState>
    </main>
  );
}
