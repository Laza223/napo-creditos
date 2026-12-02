"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { NapoLogo } from "@/components/brand/napo-logo";
import { Notice } from "@/components/shared/bits";
import { Field, Segmented, TextInput } from "@/components/shared/fields";
import { Button } from "@/components/ui/button";
import { demoActions, homeFor, useBrand, useDemoData } from "@/store/demo-store";
import { SEED_IDS } from "@/data/mock-seed";
import type { Role } from "@/types/domain";

/** A dónde va cada rol después de entrar. Solo se respeta `next` si es una pantalla de su propio portal. */
function destination(role: Role, next: string | null): string {
  const home = homeFor(role);
  return next && (next === home || next.startsWith(`${home}/`)) ? next : home;
}

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const brand = useBrand();
  const data = useDemoData();
  const [mode, setMode] = useState<"customer" | "team">("customer");
  const [dni, setDni] = useState("");
  const [pin, setPin] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (mode === "customer") {
      const result = demoActions.loginCustomer(dni, pin);
      if (!result.ok) return setError(result.error);
      router.push(destination("customer", params.get("next")));
    } else {
      const result = demoActions.loginTeam(email, password);
      if (!result.ok) return setError(result.error);
      router.push(destination(result.role, params.get("next")));
    }
  };

  // Datos de ejemplo para completar el formulario en la demo (salen de los datos cargados, no están escritos acá).
  const raul = data.customers.find((c) => c.id === SEED_IDS.raul);
  const napo = data.team.find((m) => m.id === SEED_IDS.owner);
  const lucas = data.team.find((m) => m.id === SEED_IDS.lucas);

  return (
    <main className="mx-auto flex min-h-[calc(100dvh-3rem-env(safe-area-inset-top))] w-full max-w-lg flex-col px-4 pt-8 pb-8">
      <div className="flex flex-col items-center text-center">
        <NapoLogo variant="monogram" className="size-16" />
        <p className="mt-3 font-display text-base font-semibold tracking-[0.06em] text-fg">{brand.brandName}</p>
        <h1 className="mt-5 text-2xl leading-tight font-semibold text-fg">Entrá a tu cuenta</h1>
      </div>

      <Segmented
        className="mt-6"
        ariaLabel="Tipo de cuenta"
        value={mode}
        onChange={(value) => {
          setMode(value);
          setError(null);
        }}
        options={[
          { value: "customer", label: "Soy cliente" },
          { value: "team", label: "Trabajo acá" },
        ]}
      />

      <form onSubmit={submit} className="mt-5 flex flex-col gap-4" noValidate>
        {mode === "customer" ? (
          <>
            <Field label="Tu DNI" hint="Solo los números, sin puntos.">
              {({ id, describedBy }) => (
                <TextInput
                  id={id}
                  aria-describedby={describedBy}
                  inputMode="numeric"
                  autoComplete="username"
                  value={dni}
                  onChange={(event) => setDni(event.target.value.replace(/\D/g, "").slice(0, 8))}
                  className="num h-14 text-xl"
                />
              )}
            </Field>
            <Field label="Tu código de 6 números" hint="Te lo mandamos por WhatsApp cuando te hiciste cliente." error={error}>
              {({ id, describedBy, invalid }) => (
                <TextInput
                  id={id}
                  aria-describedby={describedBy}
                  aria-invalid={invalid || undefined}
                  inputMode="numeric"
                  type="password"
                  autoComplete="current-password"
                  value={pin}
                  onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 6))}
                  className="num h-14 text-xl tracking-[0.3em]"
                />
              )}
            </Field>
          </>
        ) : (
          <>
            <Field label="Email">
              {({ id }) => (
                <TextInput id={id} type="email" inputMode="email" autoComplete="username" autoCapitalize="none" value={email} onChange={(event) => setEmail(event.target.value)} />
              )}
            </Field>
            <Field label="Contraseña" error={error}>
              {({ id, describedBy, invalid }) => (
                <TextInput
                  id={id}
                  aria-describedby={describedBy}
                  aria-invalid={invalid || undefined}
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
              )}
            </Field>
          </>
        )}
        <Button type="submit" size="lg" block>
          Entrar
        </Button>
      </form>

      <Notice tone="neutral" className="mt-8" title="Estás en la demo">
        <p>Tocá un nombre y se completan sus datos de ejemplo.</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {mode === "customer" ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setDni(raul?.dni ?? "");
                setPin(raul?.pin ?? "");
                setError(null);
              }}
            >
              Raúl, cliente
            </Button>
          ) : (
            [napo, lucas].map((member) =>
              member ? (
                <Button
                  key={member.id}
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setEmail(member.email);
                    setPassword(member.demoPassword);
                    setError(null);
                  }}
                >
                  {member.firstName}, {member.role === "owner" ? "dueño" : "vendedor"}
                </Button>
              ) : null,
            )
          )}
        </div>
      </Notice>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}
