"use client";

import { CircleHelp, House, ReceiptText } from "lucide-react";
import { PortalShell } from "@/components/shell/portal-shell";
import { usePrefs } from "@/store/prefs-store";

export default function CustomerLayout({ children }: LayoutProps<"/cliente">) {
  const textScale = usePrefs((s) => s.textScale);
  const toggleTextScale = usePrefs((s) => s.toggleTextScale);
  const large = textScale === "grande";
  return (
    <PortalShell
      role="customer"
      shortBrand
      tabs={[
        { href: "/cliente", label: "Inicio", icon: House, exact: true },
        { href: "/cliente/recibos", label: "Recibos", icon: ReceiptText },
        { href: "/cliente/ayuda", label: "Ayuda", icon: CircleHelp },
      ]}
      headerRight={
        <button
          type="button"
          onClick={toggleTextScale}
          aria-pressed={large}
          className="flex h-12 shrink-0 items-center rounded-xl border border-line px-3 text-[0.8125rem] font-semibold text-fg hover:bg-field"
        >
          {large ? "Letra normal" : "Letra más grande"}
        </button>
      }
    >
      {children}
    </PortalShell>
  );
}
