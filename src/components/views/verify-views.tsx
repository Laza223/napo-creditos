"use client";

import { Ban, Check, SearchX } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { NapoLogo } from "@/components/brand/napo-logo";
import { Ring } from "@/components/brand/ring";
import { Notice } from "@/components/shared/bits";
import { Field, TextInput } from "@/components/shared/fields";
import { Button } from "@/components/ui/button";
import { verifyPath } from "@/lib/browser";
import { formatDateTime, formatDayLong, isoToDayKey } from "@/lib/dates";
import { useBrand, useDemoData } from "@/store/demo-store";
import { certificateByCode } from "@/store/selectors";

function VerifyFrame({ children }: { children: React.ReactNode }) {
  const brand = useBrand();
  return (
    <main className="mx-auto flex min-h-[calc(100dvh-3rem-env(safe-area-inset-top))] w-full max-w-lg flex-col px-4 pt-6 pb-10">
      <div className="flex items-center gap-3">
        <NapoLogo variant="monogram" className="size-11 shrink-0" aria-hidden />
        <div className="min-w-0">
          <p className="font-display text-base leading-tight font-semibold tracking-[0.05em] text-fg">{brand.brandName}</p>
          <p className="text-[0.875rem] text-fg-muted">Verificación de certificados</p>
        </div>
      </div>
      {children}
    </main>
  );
}

/** Formulario para tipear un código cuando no se puede escanear el QR. */
export function VerifyForm({ initial = "" }: { initial?: string }) {
  const router = useRouter();
  const [code, setCode] = useState(initial);
  const clean = code.trim().toUpperCase().replace(/\s+/g, "");
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (clean) router.push(verifyPath(clean));
      }}
    >
      <Field label="Código del certificado" hint="Está al lado del QR. Ej.: NAPO-8K4M-29PQ">
        {({ id, describedBy }) => (
          <TextInput
            id={id}
            aria-describedby={describedBy}
            value={code}
            onChange={(event) => setCode(event.target.value.toUpperCase())}
            className="h-14 font-mono text-lg uppercase"
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
          />
        )}
      </Field>
      <Button type="submit" size="lg" block disabled={!clean}>
        Verificar
      </Button>
    </form>
  );
}

export function VerifyHome() {
  return (
    <VerifyFrame>
      <h1 className="mt-8 text-2xl leading-tight font-semibold text-fg">Comprobá un Libre de Deuda</h1>
      <p className="mt-2 mb-6 text-base leading-snug text-fg-muted">
        Escaneá el QR del certificado con la cámara del celular o escribí acá su código.
      </p>
      <VerifyForm />
    </VerifyFrame>
  );
}

/** Resultado público de un código: válido, revocado o inexistente. Del DNI solo se ven los últimos 3 números. */
export function VerifyResult({ code }: { code: string }) {
  const data = useDemoData();
  const view = certificateByCode(data, code);
  const shown = code.trim().toUpperCase();

  if (!view) {
    return (
      <VerifyFrame>
        <div className="mt-8 flex flex-col items-center text-center">
          <span className="grid size-20 place-items-center rounded-full border-[5px] border-line text-fg-muted">
            <SearchX className="size-9" aria-hidden />
          </span>
          <h1 className="mt-5 text-2xl leading-tight font-semibold text-fg">No encontramos ese certificado</h1>
          <p className="mt-2 font-mono text-lg font-semibold break-all text-fg">{shown}</p>
          <p className="mt-3 max-w-sm text-base leading-snug text-fg-muted">
            Ese código no corresponde a ningún Libre de Deuda emitido. Revisá que esté bien escrito.
          </p>
        </div>
        <Notice tone="neutral" className="mt-6" title="Esto es una demo">
          Los datos viven en cada celular. Un certificado emitido recién en otro teléfono solo se verifica en ese teléfono. En la
          versión real se comprueba contra el servidor, desde cualquier lado.
        </Notice>
        <div className="mt-6">
          <VerifyForm initial={shown} />
        </div>
      </VerifyFrame>
    );
  }

  const { certificate, operation } = view;
  const revoked = certificate.status === "revoked";

  return (
    <VerifyFrame>
      <div className="mt-8 flex flex-col items-center text-center">
        {revoked ? (
          <span className="grid size-24 place-items-center rounded-full border-[6px] border-danger text-danger">
            <Ban className="size-11" strokeWidth={2.5} aria-hidden />
          </span>
        ) : (
          <Ring total={operation?.installmentsCount ?? 1} paid={operation?.installmentsCount ?? 1} size={96} stroke={7} className="animate-stamp" label="Certificado válido">
            <Check className="size-11 text-success" strokeWidth={3} aria-hidden />
          </Ring>
        )}
        <h1 className={revoked ? "mt-5 text-[1.75rem] leading-tight font-bold text-danger-text" : "mt-5 text-[1.75rem] leading-tight font-bold text-success-text"}>
          {revoked ? "Certificado revocado" : "Certificado válido"}
        </h1>
        <p className="mt-2 max-w-sm text-base leading-snug text-fg-muted">
          {revoked
            ? "Este Libre de Deuda fue dejado sin efecto. No sirve como constancia."
            : "Este Libre de Deuda es auténtico y sigue vigente."}
        </p>
      </div>

      <dl className="mt-6 divide-y divide-hairline rounded-2xl border border-hairline bg-surface px-4 shadow-card">
        {[
          { label: "Código", value: <span className="font-mono">{certificate.code}</span> },
          { label: "Titular", value: view.holderName },
          { label: "DNI", value: <span className="num">{view.dniMasked}</span> },
          { label: "Por", value: operation?.itemName ?? "—" },
          {
            label: "Terminó de pagar el",
            value: formatDayLong(isoToDayKey(certificate.issuedAt), { withYear: true, weekday: false }),
          },
          ...(revoked && certificate.revokedAt ? [{ label: "Revocado el", value: `${formatDateTime(certificate.revokedAt)} h` }] : []),
        ].map((item) => (
          <div key={item.label} className="flex items-baseline justify-between gap-4 py-3">
            <dt className="shrink-0 text-[0.9375rem] text-fg-muted">{item.label}</dt>
            <dd className="min-w-0 text-right text-base font-semibold text-fg">{item.value}</dd>
          </div>
        ))}
      </dl>

      <p className="mt-4 text-[0.9375rem] leading-snug text-fg-muted">
        Por privacidad solo mostramos los últimos 3 números del DNI. Compará el nombre con el de la persona que te mostró el certificado.
      </p>

      <Button asChild variant="secondary" block className="mt-6">
        <Link href="/verificar">Verificar otro código</Link>
      </Button>
    </VerifyFrame>
  );
}
