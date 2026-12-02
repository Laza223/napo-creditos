"use client";

import { HandCoins, Package, Users, Wallet } from "lucide-react";
import type * as React from "react";
import { RoleGate } from "@/components/demo/role-gate";
import { OperationDrawers } from "@/components/shared/operation-forms";
import { PortalShell, type NavItem } from "@/components/shared/portal-shell";
import { QuickPaymentDrawer } from "@/components/shared/quick-payment-drawer";
import { useCurrentMember, useDerived } from "@/store/demo-store";
import { moneyInHandByCollector } from "@/store/selectors";

function SellerShell({ children }: { children: React.ReactNode }) {
  const member = useCurrentMember();
  const inHand = useDerived((data) =>
    member ? (moneyInHandByCollector(data).find((r) => r.collectorId === member.id)?.payments.length ?? 0) : 0,
  );
  const items: NavItem[] = [
    { href: "/vendedor", label: "Cobros", icon: HandCoins, exact: true },
    { href: "/vendedor/catalogo", label: "Catálogo", icon: Package },
    { href: "/vendedor/clientes", label: "Clientes", icon: Users },
    { href: "/vendedor/caja", label: "Mi Caja", icon: Wallet, badge: inHand || undefined },
  ];
  return (
    <PortalShell items={items} roleLabel="Vendedor" userName={member ? `${member.firstName} ${member.lastName}` : ""}>
      {children}
      <QuickPaymentDrawer />
      <OperationDrawers />
    </PortalShell>
  );
}

export default function SellerLayout({ children }: { children: React.ReactNode }) {
  return (
    <RoleGate role="seller">
      <SellerShell>{children}</SellerShell>
    </RoleGate>
  );
}
