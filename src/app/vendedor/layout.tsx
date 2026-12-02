"use client";

import { HandCoins, House, Package, Users, Wallet } from "lucide-react";
import { PortalShell } from "@/components/shell/portal-shell";
import { ui } from "@/store/ui-store";

export default function SellerLayout({ children }: LayoutProps<"/vendedor">) {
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
    >
      {children}
    </PortalShell>
  );
}
