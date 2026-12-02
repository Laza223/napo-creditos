import { Car, House, Smartphone } from "lucide-react";
import type * as React from "react";
import { BRAND_SETTINGS } from "@/config/brand";

/**
 * Logo de NAPO CRÉDITOS en SVG, fiel al original.
 * - `mark`: la N con escuadra abierta, en `currentColor` (sirve sobre negro o sobre papel).
 * - `monogram`: la N blanca sobre círculo negro con aro fino (ícono de app, encabezados).
 * - `seal`: el sello circular completo con nombre, bajada, rubros y lema.
 */

/** N geométrica + escuadra abierta, dibujada en una caja de 120×120. */
export function MarkShapes() {
  return (
    <>
      {/* Escuadra: arriba → derecha → abajo, abierta a la izquierda, con cortes a 45° */}
      <path d="M41 13.5 L46 18.5 L101.5 18.5 L101.5 101.5 L49 101.5 L44 106.5 L106.5 106.5 L106.5 13.5 Z" />
      {/* N */}
      <path d="M17 30 H29.5 V96 H17 Z" />
      <path d="M77.5 30 H90 V96 H77.5 Z" />
      <path d="M17 30 H29.5 L90 96 H77.5 Z" />
    </>
  );
}

type Variant = "mark" | "monogram" | "seal";

interface NapoLogoProps extends Omit<React.SVGProps<SVGSVGElement>, "children"> {
  variant?: Variant;
  brandName?: string;
  tagline?: string;
  slogan?: string;
  title?: string;
}

const DISPLAY_FONT = "var(--font-montserrat), Montserrat, sans-serif";

export function NapoLogo({
  variant = "mark",
  brandName = BRAND_SETTINGS.brandName,
  tagline = BRAND_SETTINGS.tagline,
  slogan = BRAND_SETTINGS.slogan,
  title,
  ...props
}: NapoLogoProps) {
  const label = title ?? brandName;

  if (variant === "mark") {
    return (
      <svg viewBox="0 0 120 120" fill="currentColor" role="img" aria-label={label} {...props}>
        <MarkShapes />
      </svg>
    );
  }

  if (variant === "monogram") {
    return (
      <svg viewBox="0 0 120 120" role="img" aria-label={label} {...props}>
        <circle cx="60" cy="60" r="60" fill="#000" />
        <circle cx="60" cy="60" r="55.5" fill="none" stroke="#fff" strokeWidth="1.25" />
        <g fill="#fff" transform="translate(30 30) scale(0.5)">
          <MarkShapes />
        </g>
      </svg>
    );
  }

  const rubros = [
    { Icon: Car, label: "VEHÍCULOS", x: 94 },
    { Icon: Smartphone, label: "CELULARES", x: 200 },
    { Icon: House, label: "ELECTRODOMÉSTICOS", x: 306 },
  ];

  return (
    <svg viewBox="0 0 400 400" role="img" aria-label={label} {...props}>
      <circle cx="200" cy="200" r="200" fill="#000" />
      <circle cx="200" cy="200" r="191" fill="none" stroke="#fff" strokeWidth="2" />
      <g fill="#fff" transform="translate(155 62) scale(0.75)">
        <MarkShapes />
      </g>
      <text
        x="200"
        y="196"
        textAnchor="middle"
        fill="#fff"
        fontFamily={DISPLAY_FONT}
        fontWeight="600"
        fontSize="37"
        textLength="292"
        lengthAdjust="spacingAndGlyphs"
      >
        {brandName}
      </text>
      <rect x="176" y="212" width="48" height="2" fill="#fff" />
      <text
        x="200"
        y="243"
        textAnchor="middle"
        fill="#fff"
        fontFamily={DISPLAY_FONT}
        fontWeight="500"
        fontSize="12.5"
        letterSpacing="3.2"
      >
        {tagline}
      </text>
      {rubros.map(({ Icon, label: rubro, x }, index) => (
        <g key={rubro}>
          <Icon x={x - 14} y={258} width={28} height={28} color="#fff" strokeWidth={1.4} aria-hidden />
          <text
            x={x}
            y={304}
            textAnchor="middle"
            fill="#fff"
            fontFamily={DISPLAY_FONT}
            fontWeight="500"
            fontSize="7.6"
            letterSpacing="0.9"
          >
            {rubro}
          </text>
          {index < 2 ? <rect x={x + (index === 0 ? 52 : 54)} y={262} width="1.2" height="24" fill="#fff" /> : null}
        </g>
      ))}
      <text
        x="200"
        y="340"
        textAnchor="middle"
        fill="#fff"
        fontFamily={DISPLAY_FONT}
        fontWeight="500"
        fontSize="8.6"
        letterSpacing="2.6"
      >
        {slogan}
      </text>
    </svg>
  );
}

/** Logotipo en una línea: monograma + nombre de la marca. Para encabezados. */
export function BrandLockup({ brandName, className }: { brandName: string; className?: string }) {
  return (
    <span className={className} style={{ display: "inline-flex", alignItems: "center", gap: "0.625rem" }}>
      <NapoLogo variant="monogram" className="size-9 shrink-0" aria-hidden />
      <span className="font-display text-[0.9375rem] font-semibold tracking-[0.04em]">{brandName}</span>
    </span>
  );
}
