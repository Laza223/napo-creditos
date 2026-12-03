"use client";

import { House, Package, Plus, Settings, Users, Wallet } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { PortalShell } from "@/components/shell/portal-shell";
import { useDemoData, useToday } from "@/store/demo-store";
import { moneyInHandByCollector, ownerInbox } from "@/store/selectors";
import { ui } from "@/store/ui-store";

export default function OwnerLayout({ children }: LayoutProps<"/admin">) {
  const data = useDemoData();
  const today = useToday();
  // Lo que espera al dueño en Caja: cobradores con plata en mano + transferencias por confirmar.
  const cashBadge = useMemo(
    () => moneyInHandByCollector(data).length + ownerInbox(data, today).transfers.length,
    [data, today],
  );
  return (
    <PortalShell
      role="owner"
      tabs={[
        { href: "/admin", label: "Inicio", icon: House, exact: true },
        { href: "/admin/clientes", label: "Clientes", icon: Users },
        { href: "/admin/stock", label: "Stock", icon: Package },
        { href: "/admin/caja", label: "Caja", icon: Wallet, badge: cashBadge },
      ]}
      action={{ label: "Cargar", icon: Plus, onClick: () => ui.show("newMenu", true) }}
      headerRight={
        <Link
          href="/admin/configuracion"
          aria-label="Configuración"
          className="grid size-12 shrink-0 place-items-center rounded-xl text-fg-muted hover:bg-field hover:text-fg"
        >
          <Settings className="size-6" aria-hidden />
        </Link>
      }
    >
      {children}
    </PortalShell>
  );
}
