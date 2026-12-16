import type { Metadata, Viewport } from "next";
import { Anybody, Archivo } from "next/font/google";
import "./globals.css";
import { AppGate } from "@/components/app-gate";

const text = Archivo({ subsets: ["latin", "latin-ext"], variable: "--font-text" });
const display = Anybody({ subsets: ["latin", "latin-ext"], axes: ["wdth"], variable: "--font-display" });

export const metadata: Metadata = {
  title: "Practic GenZ",
  description: "Co máš doma, co z toho uvařit a co dokoupit.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#8CC8F5" },
    { media: "(prefers-color-scheme: dark)", color: "#102C48" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="cs" className={`${text.variable} ${display.variable}`}>
      <body>
        <AppGate>{children}</AppGate>
      </body>
    </html>
  );
}
