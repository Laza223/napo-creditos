import type { BrandSettings } from "@/types/domain";

/**
 * Marca por defecto. Es el punto de partida de la configuración que edita el Dueño
 * en /admin/configuracion: el store guarda la copia viva y la UI la lee con `useBrand()`.
 * Para otra financiera se cambia este archivo (en producción, la fila `brand_settings`).
 */
export const BRAND_SETTINGS: BrandSettings = {
  brandName: "NAPO CRÉDITOS",
  tagline: "COMPRA • VENTA • FINANCIACIÓN",
  slogan: "TU PRÓXIMA COMPRA, MÁS CERCA",
  whatsapp: "5492323000000",
  transferAlias: "NAPO.CREDITOS.LUJAN",
  transferHolder: "Napo Créditos",
  location: "Luján, Buenos Aires",
  certificatePrefix: "NAPO",
  lateFee: {
    enabled: true,
    mode: "percent",
    per: "once",
    percentBps: 500,
    fixedCents: { ARS: 500_000, USD: 500 },
  },
  demoWhatsappOverride: "",
};

/** "NAPO CRÉDITOS" → "Napo Créditos", para textos corridos y mensajes. */
export function brandDisplayName(brandName: string): string {
  return brandName
    .toLocaleLowerCase("es-AR")
    .split(" ")
    .map((word) => (word ? word.charAt(0).toLocaleUpperCase("es-AR") + word.slice(1) : word))
    .join(" ");
}
