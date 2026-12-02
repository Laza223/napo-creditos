"use client";

import { BadgePercent, LayoutDashboard, Package, ReceiptText, Settings, Users, Wallet } from "lucide-react";
import type * as React from "react";
import { RoleGate } from "@/components/demo/role-gate";
import { OperationDrawers } from "@/components/shared/operation-forms";
import { PortalShell, type NavItem } from "@/components/shared/portal-shell";
import { QuickPaymentDrawer } from "@/components/shared/quick-payment-drawer";
import { useCurrentMember, useDerived } from "@/store/demo-store";
import { moneyInHandTotal, pendingOwnerTransfers } from "@/store/selectors";

function OwnerShell({ children }: { children: React.ReactNode }) {
  const member = useCurrentMember();
  const counts = useDerived((data) => ({
    caja: moneyInHandTotal(data).count + pendingOwnerTransfers(data).length,
    approvals: data.operations.filter((o) => o.status === "pending_approval").length,
    eligible: data.commissions.filter((c) => c.status === "eligible").length,
  }));
  const items: NavItem[] = [
    { href: "/admin", label: "Inicio", icon: LayoutDashboard, exact: true, badge: counts.approvals || undefined },
    { href: "/admin/caja", label: "Caja", icon: Wallet, badge: counts.caja || undefined },
    { href: "/admin/operaciones", label: "Operaciones", icon: ReceiptText },
    { href: "/admin/catalogo", label: "Catálogo", icon: Package },
    { href: "/admin/comisiones", label: "Comisiones", icon: BadgePercent, badge: counts.eligible || undefined },
    { href: "/admin/clientes", label: "Clientes", icon: Users },
    { href: "/admin/configuracion", label: "Configuración", icon: Settings },
  ];
  return (
    <PortalShell items={items} mobileCount={4} roleLabel="Dueño" userName={member?.firstName ?? "Dueño"}>
      {children}
      <QuickPaymentDrawer />
      <OperationDrawers />
    </PortalShell>
  );
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <RoleGate role="owner">
      <OwnerShell>{children}</OwnerShell>
    </RoleGate>
  );
}
