"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type * as React from "react";
import { useEffect } from "react";
import { NapoLogo } from "@/components/brand/napo-logo";
import { cn } from "@/lib/utils";
import { demoActions, homeFor, useBrand, useDemoStore, useSession } from "@/store/demo-store";
import type { Role } from "@/types/domain";

export interface TabItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  /** Cantidad de cosas pendientes en esa sección. */
  badge?: number;
  /** Coincide solo con la ruta exacta (para la pestaña de inicio). */
  exact?: boolean;
}

export interface TabAction {
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  onClick: () => void;
}

/** Si no hay sesión del rol correcto, manda a la pantalla de ingreso y no dibuja nada del portal. */
function useRoleGuard(role: Role): boolean {
  const session = useSession();
  const router = useRouter();
  const pathname = usePathname();
  // Tras resetear la demo, la sesión puede apuntar a alguien que ya no existe (un cliente cargado recién).
  const exists = useDemoStore((s) =>
    session
      ? session.role === "customer"
        ? s.data.customers.some((c) => c.id === session.userId)
        : s.data.team.some((m) => m.id === session.userId)
      : false,
  );
  const allowed = session?.role === role && exists;
  useEffect(() => {
    if (allowed) return;
    if (session && !exists) {
      demoActions.logout();
      router.replace("/login");
      return;
    }
    // Con sesión de otro rol (p. ej. al cambiar de perfil en la demo) va a su propio portal;
    // sin sesión, a la pantalla de ingreso recordando a dónde quería ir.
    router.replace(session ? homeFor(session.role) : `/login?next=${encodeURIComponent(pathname)}`);
  }, [allowed, exists, session, pathname, router]);
  return allowed;
}

/**
 * Armazón de un portal: marca arriba, contenido en una columna y la barra de abajo.
 * La barra queda al alcance del pulgar; la acción más usada del portal va en el centro, más grande.
 */
export function PortalShell({
  role,
  tabs,
  action,
  headerRight,
  shortBrand = false,
  children,
}: {
  role: Role;
  /** Con `action`, tienen que ser 4: dos a cada lado del botón central. */
  tabs: TabItem[];
  action?: TabAction;
  headerRight?: React.ReactNode;
  /** Muestra solo la primera palabra de la marca (cuando el encabezado lleva un botón con texto). */
  shortBrand?: boolean;
  children: React.ReactNode;
}) {
  const allowed = useRoleGuard(role);
  const pathname = usePathname();
  const brand = useBrand();
  if (!allowed) return null;

  const left = action ? tabs.slice(0, 2) : tabs;
  const right = action ? tabs.slice(2) : [];
  const renderTab = (tab: TabItem) => {
    const active = tab.exact ? pathname === tab.href : pathname.startsWith(tab.href);
    const Icon = tab.icon;
    return (
      <Link
        key={tab.href}
        href={tab.href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "relative flex min-h-16 min-w-0 flex-1 flex-col items-center justify-center gap-1 px-1 transition-colors",
          active ? "text-fg" : "text-fg-subtle hover:text-fg",
        )}
      >
        <span className="relative">
          <Icon className="size-6" strokeWidth={active ? 2.25 : 1.75} aria-hidden />
          {tab.badge ? (
            <span className="num absolute -top-1.5 -right-2.5 grid h-[1.125rem] min-w-[1.125rem] place-items-center rounded-full bg-warning px-1 text-[0.6875rem] leading-none font-bold text-on-warning">
              {tab.badge}
              <span className="sr-only"> pendientes</span>
            </span>
          ) : null}
        </span>
        <span className={cn("max-w-full truncate text-[0.75rem] leading-none", active ? "font-bold" : "font-medium")}>
          {tab.label}
        </span>
        {active ? <span className="absolute top-0 h-0.5 w-8 rounded-full bg-ink" aria-hidden /> : null}
      </Link>
    );
  };

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-3rem-env(safe-area-inset-top))] w-full max-w-lg flex-col">
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 px-4" data-print-hide>
        <span className="flex min-w-0 items-center gap-2.5">
          <NapoLogo variant="monogram" className="size-8 shrink-0" aria-hidden />
          <span className="truncate font-display text-[0.875rem] font-semibold tracking-[0.06em] text-fg">
            {shortBrand ? brand.brandName.split(" ")[0] : brand.brandName}
          </span>
        </span>
        {headerRight}
      </header>
      <main className="flex-1 px-4 pt-2 pb-[calc(7rem+env(safe-area-inset-bottom))]">{children}</main>
      <nav
        aria-label="Secciones"
        data-print-hide
        className="fixed inset-x-0 bottom-0 z-30 border-t border-hairline bg-surface pb-safe"
      >
        <div className="mx-auto flex max-w-lg items-stretch px-1">
          {left.map(renderTab)}
          {action ? (
            <div className="flex flex-1 items-center justify-center">
              {/* El aro del logo: círculo blanco con borde negro, la etiqueta abajo como las demás pestañas. */}
              <button
                type="button"
                onClick={action.onClick}
                className="group -mt-7 flex flex-col items-center gap-1 pb-1.5 text-fg"
              >
                <span className="relative grid size-[4.25rem] place-items-center rounded-full border-[3px] border-ink bg-surface shadow-lift transition-transform group-active:scale-95">
                  <span className="absolute inset-[5px] rounded-full border border-hairline" aria-hidden />
                  <action.icon className="size-7" strokeWidth={2.25} aria-hidden />
                </span>
                <span className="text-[0.75rem] leading-none font-bold">{action.label}</span>
              </button>
            </div>
          ) : null}
          {right.map(renderTab)}
        </div>
      </nav>
    </div>
  );
}
