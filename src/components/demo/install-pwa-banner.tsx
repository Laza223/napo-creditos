"use client";

import { Download, Share, SquarePlus, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { NapoLogo } from "@/components/shared/napo-logo";
import { Button } from "@/components/ui/button";
import { brandDisplayName } from "@/config/brand";
import { useBrand } from "@/store/demo-store";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "napo-install-dismissed";

function isStandalone(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIosSafari(): boolean {
  const ua = navigator.userAgent;
  const iOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  return iOS && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
}

/**
 * Invitación discreta a instalar la app.
 * Android/Chrome: botón "Instalar". iPhone (Safari): pasos "Compartir → Agregar a inicio".
 * Se cierra y no vuelve a aparecer.
 */
export function InstallPwaBanner() {
  const brand = useBrand();
  const pathname = usePathname();
  const [promptEvent, setPromptEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [mode, setMode] = useState<"hidden" | "android" | "ios">("hidden");

  useEffect(() => {
    if (isStandalone() || window.localStorage.getItem(DISMISS_KEY)) return;
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setPromptEvent(event as BeforeInstallPromptEvent);
      setMode("android");
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    let timer: number | undefined;
    if (isIosSafari()) timer = window.setTimeout(() => setMode("ios"), 2500);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      if (timer) window.clearTimeout(timer);
    };
  }, []);

  if (mode === "hidden" || pathname?.startsWith("/verificar")) return null;

  const dismiss = () => {
    window.localStorage.setItem(DISMISS_KEY, "1");
    setMode("hidden");
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(88px+env(safe-area-inset-bottom))] z-40 flex justify-center px-3 lg:bottom-6 print:hidden">
      <div className="pointer-events-auto flex w-full max-w-md animate-rise items-start gap-3 rounded-2xl border border-line bg-surface p-3.5 shadow-lift">
        <NapoLogo variant="monogram" className="size-11 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="font-display text-[15px] font-semibold text-ink">
            Instalá {brandDisplayName(brand.brandName)} en tu celular
          </p>
          {mode === "ios" ? (
            <p className="mt-1 text-sm leading-relaxed text-fg-muted">
              Tocá <Share className="inline size-4 align-[-3px]" aria-label="Compartir" /> abajo y después{" "}
              <span className="font-medium text-ink">
                <SquarePlus className="inline size-4 align-[-3px]" /> Agregar a inicio
              </span>
              .
            </p>
          ) : (
            <>
              <p className="mt-1 text-sm text-fg-muted">Queda como una app, sin tienda y sin ocupar lugar.</p>
              <Button
                size="sm"
                className="mt-2.5"
                onClick={async () => {
                  if (!promptEvent) return;
                  await promptEvent.prompt();
                  await promptEvent.userChoice;
                  dismiss();
                }}
              >
                <Download /> Instalar app
              </Button>
            </>
          )}
        </div>
        <button
          type="button"
          onClick={dismiss}
          className="flex size-9 shrink-0 items-center justify-center rounded-full text-fg-subtle hover:bg-field"
          aria-label="Cerrar"
        >
          <X className="size-4" />
        </button>
      </div>
    </div>
  );
}
