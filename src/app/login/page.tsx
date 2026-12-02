"use client";

import { Delete, Eye, EyeOff, LogIn } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import type * as React from "react";
import { toast } from "sonner";
import { NapoLogo } from "@/components/shared/napo-logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { brandDisplayName } from "@/config/brand";
import { SEED_IDS } from "@/data/mock-seed";
import { formatDni } from "@/lib/codes";
import { cn } from "@/lib/utils";
import { demoActions, homeFor, useBrand, useDemoData } from "@/store/demo-store";
import type { Role } from "@/types/domain";

export default function LoginPage() {
  return (
    <Suspense>
      <LoginScreen />
    </Suspense>
  );
}

function LoginScreen() {
  const brand = useBrand();
  const params = useSearchParams();
  const router = useRouter();
  const initialTab = params.get("perfil") === "owner" || params.get("perfil") === "seller" ? "team" : "customer";
  const [tab, setTab] = useState<"customer" | "team">(initialTab);

  function goHome(role: Role) {
    const next = params.get("next");
    router.replace(next && next.startsWith(homeFor(role)) ? next : homeFor(role));
  }

  return (
    <main className="mx-auto flex min-h-[calc(100dvh-44px)] w-full max-w-md flex-col px-5 pt-8 pb-10">
      <header className="flex flex-col items-center text-center">
        <NapoLogo variant="monogram" className="size-16" />
        <h1 className="mt-4 font-display text-2xl font-semibold tracking-wide text-ink">{brand.brandName}</h1>
        <p className="mt-1 text-[13px] font-medium tracking-[0.18em] text-fg-subtle">{brand.tagline}</p>
      </header>

      <div className="mt-8 grid grid-cols-2 rounded-xl bg-surface p-1 shadow-card" role="tablist" aria-label="Tipo de ingreso">
        {(
          [
            ["customer", "Soy Cliente"],
            ["team", "Acceso Equipo"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={cn(
              "h-12 rounded-lg text-base font-semibold transition-colors",
              tab === key ? "bg-ink text-on-ink" : "text-fg-muted hover:text-ink",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <section className="mt-5 rounded-2xl bg-surface p-5 shadow-card" role="tabpanel">
        {tab === "customer" ? <CustomerLogin onDone={() => goHome("customer")} /> : <TeamLogin onDone={goHome} />}
      </section>

      <p className="mt-auto pt-8 text-center text-sm text-fg-subtle">
        ¿Problemas para entrar? Escribinos por WhatsApp a {brandDisplayName(brand.brandName)}.
      </p>
    </main>
  );
}

function CustomerLogin({ onDone }: { onDone: () => void }) {
  const data = useDemoData();
  const raul = data.customers.find((c) => c.id === SEED_IDS.raul);
  const [dni, setDni] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);

  function submit(dniValue = dni, pinValue = pin) {
    const result = demoActions.loginCustomer(dniValue, pinValue);
    if (!result.ok) {
      setError(result.error);
      setPin("");
      return;
    }
    toast.success("¡Bienvenido!");
    onDone();
  }

  function press(digit: string) {
    setError(null);
    setPin((current) => {
      const next = (current + digit).slice(0, 6);
      if (next.length === 6 && dni.replace(/\D/g, "").length >= 7) window.setTimeout(() => submit(dni, next), 120);
      return next;
    });
  }

  return (
    <div className="grid gap-5">
      <div className="grid gap-2">
        <Label htmlFor="dni" className="text-base font-semibold text-ink">
          Tu DNI
        </Label>
        <Input
          id="dni"
          inputMode="numeric"
          autoComplete="off"
          placeholder="Ej.: 16.420.412"
          value={formatDni(dni)}
          onChange={(event) => {
            setError(null);
            setDni(event.target.value.replace(/\D/g, "").slice(0, 8));
          }}
          className="h-14 text-xl tracking-wide num"
        />
      </div>

      <div className="grid gap-3">
        <p className="text-base font-semibold text-ink" id="pin-label">
          Tu código de 6 números
        </p>
        <div className="flex justify-center gap-2.5" aria-labelledby="pin-label" aria-live="polite">
          {Array.from({ length: 6 }, (_, index) => (
            <span
              key={index}
              className={cn(
                "flex size-11 items-center justify-center rounded-lg border-2 text-xl font-semibold num",
                index < pin.length ? "border-ink bg-ink text-on-ink" : "border-line bg-surface",
              )}
            >
              {index < pin.length ? "•" : ""}
            </span>
          ))}
        </div>
        <div className="mt-1 grid grid-cols-3 gap-2.5">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((digit) => (
            <KeypadKey key={digit} onClick={() => press(digit)}>
              {digit}
            </KeypadKey>
          ))}
          <KeypadKey onClick={() => setPin("")} label="Borrar todo" muted>
            Borrar
          </KeypadKey>
          <KeypadKey onClick={() => press("0")}>0</KeypadKey>
          <KeypadKey onClick={() => setPin((p) => p.slice(0, -1))} label="Borrar el último número" muted>
            <Delete className="size-6" />
          </KeypadKey>
        </div>
      </div>

      {error ? (
        <p role="alert" className="rounded-lg bg-danger-tint px-4 py-3 text-base font-medium text-danger-text">
          {error}
        </p>
      ) : null}

      <Button size="xl" className="w-full" onClick={() => submit()} disabled={pin.length < 6 || dni.length < 7}>
        <LogIn /> Entrar a mi cuenta
      </Button>

      {raul ? (
        <div className="rounded-xl border border-dashed border-line p-4">
          <p className="text-sm text-fg-muted">
            Para probar: <span className="font-medium text-ink">Raúl</span> · DNI{" "}
            <span className="num">{formatDni(raul.dni)}</span> · código <span className="num">{raul.pin}</span>
          </p>
          <Button
            variant="outline"
            className="mt-3 w-full"
            onClick={() => {
              setDni(raul.dni);
              setPin(raul.pin);
              submit(raul.dni, raul.pin);
            }}
          >
            Entrar como Raúl en 1 toque
          </Button>
        </div>
      ) : null}
    </div>
  );
}

function KeypadKey({
  children,
  onClick,
  label,
  muted = false,
}: {
  children: React.ReactNode;
  onClick: () => void;
  label?: string;
  muted?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={cn(
        "flex h-14 items-center justify-center rounded-xl text-2xl font-semibold num transition-colors active:scale-[0.97]",
        muted ? "text-base font-medium text-fg-muted hover:bg-field" : "bg-field text-ink hover:bg-hairline",
      )}
    >
      {children}
    </button>
  );
}

function TeamLogin({ onDone }: { onDone: (role: Role) => void }) {
  const data = useDemoData();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function submit(emailValue = email, passwordValue = password) {
    const result = demoActions.loginTeam(emailValue, passwordValue);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onDone(result.role);
  }

  const quick = data.team.filter((m) => m.id === SEED_IDS.owner || m.id === SEED_IDS.lucas);

  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <div className="grid gap-2">
        <Label htmlFor="email" className="text-[15px] font-semibold text-ink">
          Email
        </Label>
        <Input
          id="email"
          type="email"
          autoComplete="username"
          placeholder="nombre@napocreditos.com.ar"
          value={email}
          onChange={(event) => {
            setError(null);
            setEmail(event.target.value);
          }}
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="password" className="text-[15px] font-semibold text-ink">
          Contraseña
        </Label>
        <div className="relative">
          <Input
            id="password"
            type={show ? "text" : "password"}
            autoComplete="current-password"
            value={password}
            onChange={(event) => {
              setError(null);
              setPassword(event.target.value);
            }}
            className="pr-12"
          />
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            className="absolute top-1/2 right-1.5 flex size-9 -translate-y-1/2 items-center justify-center rounded-md text-fg-subtle hover:bg-field"
            aria-label={show ? "Ocultar contraseña" : "Mostrar contraseña"}
          >
            {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
          </button>
        </div>
      </div>
      {error ? (
        <p role="alert" className="rounded-lg bg-danger-tint px-4 py-3 text-[15px] font-medium text-danger-text">
          {error}
        </p>
      ) : null}
      <Button type="submit" size="lg" className="w-full" disabled={!email || !password}>
        <LogIn /> Entrar
      </Button>

      <div className="mt-1 grid gap-2 rounded-xl border border-dashed border-line p-4">
        <p className="text-sm text-fg-muted">Entrar en 1 toque (demo):</p>
        {quick.map((member) => (
          <Button
            key={member.id}
            type="button"
            variant="outline"
            className="justify-between"
            onClick={() => submit(member.email, member.demoPassword)}
          >
            <span>
              {member.firstName} {member.lastName}
            </span>
            <span className="text-sm font-normal text-fg-subtle">{member.role === "owner" ? "Dueño" : "Vendedor"}</span>
          </Button>
        ))}
      </div>
    </form>
  );
}
