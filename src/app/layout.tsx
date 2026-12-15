import type { Metadata } from "next";
import { config } from "@fortawesome/fontawesome-svg-core";
import "@fortawesome/fontawesome-svg-core/styles.css";
import { Anton, Bricolage_Grotesque, Caveat_Brush, Fraunces, Inter, Shrikhand } from "next/font/google";
import { Sidebar } from "@/components/Sidebar";
import { StoreProvider } from "@/lib/store";
import "./globals.css";

config.autoAddCss = false;

const bricolage = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-bricolage", display: "swap" });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
// Polices des styles typographiques (slogans composés par l'application).
const anton = Anton({ subsets: ["latin"], weight: "400", variable: "--font-anton", display: "swap" });
const shrikhand = Shrikhand({ subsets: ["latin"], weight: "400", variable: "--font-shrikhand", display: "swap" });
const caveat = Caveat_Brush({ subsets: ["latin"], weight: "400", variable: "--font-caveat", display: "swap" });
const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-fraunces", display: "swap" });

export const metadata: Metadata = {
  title: "Mauvaise Idée Studio — Atelier",
  description: "Pilotage de la création, de la validation et de la distribution des designs.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${bricolage.variable} ${inter.variable} ${anton.variable} ${shrikhand.variable} ${caveat.variable} ${fraunces.variable}`}>
      <body className="antialiased">
        <StoreProvider>
          <div className="flex min-h-screen">
            <Sidebar />
            <main className="min-w-0 flex-1 px-10 py-8">{children}</main>
          </div>
        </StoreProvider>
      </body>
    </html>
  );
}
