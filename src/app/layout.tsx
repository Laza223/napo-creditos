import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Mono, Atkinson_Hyperlegible_Next, Montserrat } from "next/font/google";
import { AppProviders } from "@/components/shell/app-providers";
import { BRAND_SETTINGS } from "@/config/brand";
import { THEME_BOOT_SCRIPT } from "@/lib/theme";
import "./globals.css";

// Atkinson Hyperlegible: diseñada para baja visión, distingue 0/O y 1/l/I (montos, alias, códigos).
const atkinson = Atkinson_Hyperlegible_Next({ subsets: ["latin"], variable: "--font-atkinson", display: "swap", adjustFontFallback: false });
const atkinsonMono = Atkinson_Hyperlegible_Mono({ subsets: ["latin"], variable: "--font-atkinson-mono", display: "swap", adjustFontFallback: false });
// Montserrat: la letra del logo. Solo para el logotipo y los títulos de los documentos.
const montserrat = Montserrat({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-montserrat", display: "swap" });

export const metadata: Metadata = {
  title: { default: BRAND_SETTINGS.brandName, template: `%s · ${BRAND_SETTINGS.brandName}` },
  description: "Ventas en cuotas, préstamos y cobranzas: cuotas, recibos y caja en el celular.",
  applicationName: BRAND_SETTINGS.brandName,
  appleWebApp: { capable: true, title: "NAPO", statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#000000",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es-AR"
      data-theme="noche"
      data-portal="publico"
      suppressHydrationWarning
      className={`${atkinson.variable} ${atkinsonMono.variable} ${montserrat.variable}`}
    >
      <head>
        {/* Deja el tema en <html> antes de pintar: sin parpadeo negro → blanco en el portal del cliente. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
