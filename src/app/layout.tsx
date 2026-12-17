import type { Metadata, Viewport } from "next";
import { Anybody, Archivo, Sofia_Sans, Sofia_Sans_Extra_Condensed } from "next/font/google";
import "./globals.css";
import { RESCUE_SCRIPT } from "@/lib/live-update";
import { LOOK_SCRIPT } from "@/lib/look";

// Stáhnou se jen písma, která zvolená verze opravdu použije. Klasika má písmo telefonu.
// Náhradní písmo od Next je Arial, který Android nemá, a document.fonts.load by kvůli němu selhalo.
const archivo = Archivo({ subsets: ["latin", "latin-ext"], variable: "--font-archivo", preload: false, adjustFontFallback: false });
const anybody = Anybody({ subsets: ["latin", "latin-ext"], axes: ["wdth"], variable: "--font-anybody", preload: false, adjustFontFallback: false });
const sofia = Sofia_Sans({ subsets: ["latin", "latin-ext"], variable: "--font-sofia", preload: false, adjustFontFallback: false });
const condensed = Sofia_Sans_Extra_Condensed({ subsets: ["latin", "latin-ext"], variable: "--font-sofia-condensed", preload: false, adjustFontFallback: false });

export const metadata: Metadata = {
  title: "Practic GenZ",
  description: "Co máš doma, co z toho uvařit a co dokoupit.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="cs" suppressHydrationWarning className={`${archivo.variable} ${anybody.variable} ${sofia.variable} ${condensed.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: LOOK_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: RESCUE_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}