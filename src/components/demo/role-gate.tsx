"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import type * as React from "react";
import type { Role } from "@/types/domain";
import { useSession } from "@/store/demo-store";

/** Si no hay sesión del rol del portal, manda al ingreso. */
export function RoleGate({ role, children }: { role: Role; children: React.ReactNode }) {
  const session = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const allowed = session?.role === role;

  useEffect(() => {
    if (!allowed) router.replace(`/login?next=${encodeURIComponent(pathname)}&perfil=${role}`);
  }, [allowed, pathname, role, router]);

  if (!allowed) return null;
  return <>{children}</>;
}
