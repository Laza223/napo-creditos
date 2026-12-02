"use client";

import { LogOut, MoreHorizontal } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import type * as React from "react";
import { NapoLogo } from "@/components/shared/napo-logo";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { demoActions, useBrand } from "@/store/demo-store";

export interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  badge?: number;
  /** Coincidencia exacta (para la raíz del portal). */
  exact?: boolean;
}

function isActive(pathname: string, item: NavItem): boolean {
  return item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
}

/**
 * Armazón de cada portal: header negro de marca + barra inferior en el celular,
 * sidebar en escritorio. En el celular, lo que no entra en la barra va en "Más".
 */
export function PortalShell({
  items,
  mobileCount = items.length,
  roleLabel,
  userName,
  variant = "team",
  children,
}: {
  items: NavItem[];
  mobileCount?: number;
  roleLabel: string;
  userName: string;
  variant?: "team" | "customer";
  children: React.ReactNode;
}) {
  const pathname = usePathname() ?? "";
  const router = useRouter();
  const brand = useBrand();
  const [moreOpen, setMoreOpen] = useState(false);
  const isCustomer = variant === "customer";
  const primary = items.slice(0, mobileCount);
  const extra = items.slice(mobileCount);
  const moreActive = extra.some((item) => isActive(pathname, item));

  function logout() {
    demoActions.logout();
    router.replace("/login");
  }

  return (
    <div className="min-h-dvh lg:flex">
      {/* Sidebar (escritorio) */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-line bg-surface lg:flex">
        <div className="flex items-center gap-3 bg-ink px-5 py-5 text-on-ink">
          <NapoLogo variant="monogram" className="size-10 shrink-0" />
          <div className="min-w-0">
            <p className="truncate font-display text-[15px] font-semibold tracking-[0.08em]">{brand.brandName}</p>
            <p className="text-xs text-white/60">{roleLabel}</p>
          </div>
        </div>
        <nav className="flex-1 overflow-y-auto p-3" aria-label="Secciones">
          <ul className="grid gap-1">
            {items.map((item) => {
              const active = isActive(pathname, item);
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex h-11 items-center gap-3 rounded-lg px-3 text-[15px] font-medium transition-colors",
                      active ? "bg-ink text-on-ink" : "text-fg-muted hover:bg-field hover:text-ink",
                    )}
                  >
                    <Icon className="size-5" strokeWidth={1.75} />
                    <span className="flex-1">{item.label}</span>
                    {item.badge ? <NavBadge value={item.badge} inverted={active} /> : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="border-t border-line p-3">
          <div className="flex items-center gap-3 rounded-lg px-2 py-2">
            <span className="flex size-9 items-center justify-center rounded-full bg-field font-display text-sm font-semibold text-ink">
              {userName.charAt(0)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-ink">{userName}</p>
              <p className="text-xs text-fg-subtle">{roleLabel}</p>
            </div>
            <button
              type="button"
              onClick={logout}
              className="flex size-9 items-center justify-center rounded-md text-fg-subtle hover:bg-field hover:text-ink"
              aria-label="Cerrar sesión"
            >
              <LogOut className="size-4" />
            </button>
          </div>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        {/* Header (celular) */}
        <header className="sticky top-0 z-30 bg-ink text-on-ink lg:hidden">
          <div className="mx-auto flex h-16 max-w-3xl items-center gap-3 px-4">
            <NapoLogo variant="monogram" className="size-10 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-[15px] font-semibold tracking-[0.08em]">{brand.brandName}</p>
              <p className={cn("truncate text-white/65", isCustomer ? "text-sm" : "text-xs")}>
                {userName} · {roleLabel}
              </p>
            </div>
            <button
              type="button"
              onClick={logout}
              className={cn(
                "flex shrink-0 items-center gap-1.5 rounded-full border border-white/20 px-3 font-medium text-white/85 hover:bg-white/10",
                isCustomer ? "h-11 text-[15px]" : "h-9 text-sm",
              )}
            >
              <LogOut className="size-4" />
              Salir
            </button>
          </div>
        </header>

        <main
          className={cn(
            "mx-auto w-full px-4 pt-5 pb-[calc(104px+env(safe-area-inset-bottom))] lg:px-8 lg:pt-8 lg:pb-12",
            isCustomer ? "max-w-2xl" : "max-w-6xl",
          )}
        >
          {children}
        </main>
      </div>

      {/* Barra inferior (celular) */}
      <nav
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
        aria-label="Secciones"
      >
        <ul className="mx-auto grid max-w-3xl" style={{ gridTemplateColumns: `repeat(${primary.length + (extra.length ? 1 : 0)}, minmax(0, 1fr))` }}>
          {primary.map((item) => (
            <li key={item.href}>
              <BottomLink item={item} active={isActive(pathname, item)} large={isCustomer} />
            </li>
          ))}
          {extra.length ? (
            <li>
              <button
                type="button"
                onClick={() => setMoreOpen(true)}
                className={cn(
                  "relative flex h-16 w-full flex-col items-center justify-center gap-1 text-[11px] font-medium",
                  moreActive ? "text-ink" : "text-fg-subtle",
                )}
              >
                <MoreHorizontal className="size-6" strokeWidth={moreActive ? 2.2 : 1.7} />
                Más
                {extra.some((item) => item.badge) ? (
                  <span className="absolute top-2.5 right-[calc(50%-18px)] size-2 rounded-full bg-warning" />
                ) : null}
              </button>
            </li>
          ) : null}
        </ul>
      </nav>

      {extra.length ? (
        <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
          <SheetContent side="bottom" className="rounded-t-2xl pb-[max(16px,env(safe-area-inset-bottom))]">
            <SheetHeader>
              <SheetTitle className="font-display text-lg text-ink">Más secciones</SheetTitle>
              <SheetDescription className="sr-only">Otras secciones del panel</SheetDescription>
            </SheetHeader>
            <ul className="grid gap-1 px-4 pb-2">
              {extra.map((item) => {
                const Icon = item.icon;
                const active = isActive(pathname, item);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setMoreOpen(false)}
                      className={cn(
                        "flex h-14 items-center gap-3 rounded-xl px-4 text-base font-medium",
                        active ? "bg-ink text-on-ink" : "text-ink hover:bg-field",
                      )}
                    >
                      <Icon className="size-5" />
                      <span className="flex-1">{item.label}</span>
                      {item.badge ? <NavBadge value={item.badge} inverted={active} /> : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </SheetContent>
        </Sheet>
      ) : null}
    </div>
  );
}

function BottomLink({ item, active, large }: { item: NavItem; active: boolean; large: boolean }) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative flex w-full flex-col items-center justify-center gap-1 font-medium transition-colors",
        large ? "h-[72px] text-[15px]" : "h-16 text-[11px]",
        active ? "text-ink" : "text-fg-subtle",
      )}
    >
      <span
        className={cn(
          "flex items-center justify-center rounded-full transition-colors",
          large ? "h-8 w-14" : "h-7 w-12",
          active ? "bg-ink text-on-ink" : "",
        )}
      >
        <Icon className={large ? "size-6" : "size-5"} strokeWidth={active ? 2.1 : 1.7} />
      </span>
      {item.label}
      {item.badge ? (
        <span className="absolute top-1.5 left-[calc(50%+10px)]">
          <NavBadge value={item.badge} />
        </span>
      ) : null}
    </Link>
  );
}

function NavBadge({ value, inverted = false }: { value: number; inverted?: boolean }) {
  return (
    <span
      className={cn(
        "num inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold",
        inverted ? "bg-on-ink text-ink" : "bg-warning text-black",
      )}
    >
      {value}
    </span>
  );
}

/** Encabezado de página: título + bajada + acciones. */
export function PageHeader({
  title,
  description,
  actions,
  large = false,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  large?: boolean;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3 lg:mb-7">
      <div className="min-w-0">
        <h1 className={cn("font-display font-semibold text-ink", large ? "text-[28px] leading-tight" : "text-2xl lg:text-[28px]")}>
          {title}
        </h1>
        {description ? <p className={cn("mt-1 text-fg-muted", large ? "text-lg" : "text-[15px]")}>{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}
