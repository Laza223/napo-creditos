import { ImageResponse } from "next/og";
import { IconArt } from "@/lib/icon-art";

/** Íconos de la app instalada: /pwa-icon/192, /pwa-icon/512 y /pwa-icon/512-maskable. */
const VARIANTS: Record<string, { size: number; maskable: boolean }> = {
  "192": { size: 192, maskable: false },
  "512": { size: 512, maskable: false },
  "512-maskable": { size: 512, maskable: true },
};

export function generateStaticParams() {
  return Object.keys(VARIANTS).map((size) => ({ size }));
}

export async function GET(_request: Request, { params }: RouteContext<"/pwa-icon/[size]">) {
  const { size } = await params;
  const variant = VARIANTS[size];
  if (!variant) return new Response("No existe ese ícono", { status: 404 });
  return new ImageResponse(<IconArt size={variant.size} maskable={variant.maskable} />, {
    width: variant.size,
    height: variant.size,
  });
}
