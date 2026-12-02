import type { Metadata, Viewport } from "next";
import { Inter, Montserrat } from "next/font/google";
import type * as React from "react";
import { DemoBar } from "@/components/demo/demo-bar";
import { HydrationGate } from "@/components/demo/hydration-gate";
import { InstallPwaBanner } from "@/components/demo/install-pwa-banner";
import { DocumentViewer } from "@/components/shared/document-viewer";
import { Toaster } from "@/components/ui/sonner";
import { BRAND_SETTINGS, brandDisplayName } from "@/config/brand";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], display: "swap", variable: "--font-inter" });
const montserrat = Montserrat({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-montserrat",
  weight: ["500", "600", "700"],
});

const brand = brandDisplayName(BRAND_SETTINGS.brandName);

export const metadata: Metadata = {
  title: { default: brand, template: `%s · ${brand}` },
  description: `${BRAND_SETTINGS.tagline.replaceAll(" • ", ", ").toLowerCase()} — ${BRAND_SETTINGS.location}.`,
  applicationName: brand,
  appleWebApp: { capable: true, title: brand, statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#000000",
  colorScheme: "light",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-AR" className={`${inter.variable} ${montserrat.variable}`}>
      <body className="min-h-dvh">
        <HydrationGate>
          <DemoBar />
          {children}
          <DocumentViewer />
          <InstallPwaBanner />
        </HydrationGate>
        <Toaster position="top-center" richColors={false} closeButton />
      </body>
    </html>
  );
}
