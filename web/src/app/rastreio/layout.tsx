import type { Metadata } from "next";
import Link from "next/link";
import { MovSegBrand } from "@/components/MovSegBrand";

export const metadata: Metadata = {
  title: "Consulta de rastreio",
  robots: { index: false, follow: false },
};

export default function RastreioLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="route-paper flex min-h-screen flex-col bg-brand-paper text-brand-ink">
      <header className="border-b border-brand-warm-line bg-brand-paper">
        <div className="mx-auto flex max-w-[76rem] flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-8">
          <MovSegBrand className="movseg-brand--transparent" />
          <Link href="/login" className="action-secondary">
            Acesso da equipe
          </Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[66rem] flex-1 px-4 py-5 sm:px-8 sm:py-10">
        {children}
      </main>
      <footer className="border-t border-brand-warm-line px-4 py-5 text-center text-sm text-brand-muted">
        MovSeg · Móveis Matos &amp; Lopes
      </footer>
    </div>
  );
}
