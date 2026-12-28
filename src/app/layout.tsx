import type { Metadata, Viewport } from "next";
import { Barlow_Condensed } from "next/font/google";
import { calcolaTema, variabiliTema } from "@/lib/tema";
import "./globals.css";

// Carattere unico di MSTR: 600 per testi e moduli, 800 corsivo per titoli, numeri e pulsanti.
const barlow = Barlow_Condensed({
  subsets: ["latin"],
  weight: ["600", "800"],
  style: ["normal", "italic"],
  display: "swap",
  variable: "--font-barlow",
});

export const metadata: Metadata = {
  title: "MSTR",
  description: "Gestione dell'attività sportiva della società",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: calcolaTema(null).testata,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="it" className={`${barlow.variable} h-full antialiased`} style={variabiliTema(null)}>
      <body className="min-h-full bg-sfondo text-testo">{children}</body>
    </html>
  );
}
