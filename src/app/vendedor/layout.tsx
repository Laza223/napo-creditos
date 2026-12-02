"use client";

import { HandCoins, House, Moon, Package, Sun, Users, Wallet } from "lucide-react";
import { PortalShell } from "@/components/shell/portal-shell";
import { usePrefs } from "@/store/prefs-store";
import { ui } from "@/store/ui-store";

export default function SellerLayout({ children }: LayoutProps<"/vendedor">) {
  const sunMode = usePrefs((s) => s.sunMode);
  const toggleSunMode = usePrefs((s) => s.toggleSunMode);
  return (
    <PortalShell
      role="seller"
      tabs={[
        { href: "/vendedor", label: "Hoy", icon: House, exact: true },
        { href: "/vendedor/clientes", label: "Clientes", icon: Users },
        { href: "/vendedor/catalogo", label: "Catálogo", icon: Package },
        { href: "/vendedor/caja", label: "Mi caja", icon: Wallet },
      ]}
      action={{ label: "Cobrar", icon: HandCoins, onClick: () => ui.show("collect", true) }}
      headerRight={
        <button
          type="button"
          onClick={toggleSunMode}
          aria-pressed={sunMode}
          className="flex h-12 shrink-0 items-center gap-2 rounded-xl px-3 text-[0.875rem] font-semibold text-fg hover:bg-field"
        >
          {sunMode ? <Moon className="size-5" aria-hidden /> : <Sun className="size-5" aria-hidden />}
          {sunMode ? "Modo noche" : "Modo sol"}
        </button>
      }
    >
      {children}
    </PortalShell>
  );
}
