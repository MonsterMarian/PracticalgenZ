import type { Metadata, Viewport } from "next";
import { Sofia_Sans, Sofia_Sans_Extra_Condensed } from "next/font/google";
import "./globals.css";
import { AppGate } from "@/components/app-gate";

const text = Sofia_Sans({ subsets: ["latin", "latin-ext"], variable: "--font-text" });
const condensed = Sofia_Sans_Extra_Condensed({ subsets: ["latin", "latin-ext"], variable: "--font-cond" });

export const metadata: Metadata = {
  title: "Practic GenZ",
  description: "Co máš doma, co z toho uvařit a co dokoupit.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#E6EDEB" },
    { media: "(prefers-color-scheme: dark)", color: "#0F1513" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="cs" className={`${text.variable} ${condensed.variable}`}>
      <body>
        <AppGate>{children}</AppGate>
      </body>
    </html>
  );
}
