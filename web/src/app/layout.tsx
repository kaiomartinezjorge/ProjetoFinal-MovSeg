import type { Metadata } from "next";
import { Metricas } from "@/components/Metricas";
import "@fontsource-variable/space-grotesk";
import "@fontsource-variable/work-sans";
import "@fontsource-variable/jetbrains-mono";
import "./globals.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: {
    default: "MovSeg | Rastreabilidade moveleira",
    template: "%s | MovSeg",
  },
  description:
    "Evidências fotográficas e acompanhamento de pedidos da fábrica ao cliente. Rastreabilidade e assistência técnica para Móveis Matos & Lopes.",
  icons: { icon: "/movseg-icon.svg" },
  robots: { index: false, follow: false },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR">
      <body className="min-h-screen antialiased">
        {process.env.NEXT_PUBLIC_MOVSEG_METRICAS === "true" && <Metricas />}
        {children}
      </body>
    </html>
  );
}
