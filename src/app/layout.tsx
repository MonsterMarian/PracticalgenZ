import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AppGate } from "@/components/app-gate";

export const metadata: Metadata = {
  title: "Practic GenZ",
  description: "Co máš doma, co z toho uvařit a co dokoupit.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FDFDFD" },
    { media: "(prefers-color-scheme: dark)", color: "#09090B" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="cs">
      <body>
        <AppGate>{children}</AppGate>
      </body>
    </html>
  );
}
