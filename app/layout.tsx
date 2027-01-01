import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { Providers } from "@/components/providers";
import { canonicalOrigin, siteDescription, siteTitle } from "@/lib/seo";

// Londrina Solid nasceu das letras populares das ruas de São Paulo. Gabarito foi desenhada para uma plataforma de ensino brasileira.
const headline = localFont({ src: "../node_modules/@fontsource/londrina-solid/files/londrina-solid-latin-900-normal.woff2", weight: "900", variable: "--face-headline" });
const body = localFont({ src: "../node_modules/@fontsource-variable/gabarito/files/gabarito-latin-wght-normal.woff2", weight: "400 900", variable: "--face-body" });

export const metadata: Metadata = {
  metadataBase: new URL(canonicalOrigin),
  title: siteTitle,
  description: siteDescription,
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/favicon.ico",
    apple: "/apple-touch-icon.png"
  }
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover"
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className={`${headline.variable} ${body.variable}`} suppressHydrationWarning>
      <head>
        <meta name="theme-color" content="#FFFFFF" />
        <script dangerouslySetInnerHTML={{ __html: `try{if(localStorage.getItem("ecotuca-theme")==="dark")document.documentElement.classList.add("dark")}catch{}` }} />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
