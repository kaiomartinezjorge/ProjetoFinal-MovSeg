"use client";

import { useEffect } from "react";
import { medir } from "@/components/Metricas";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  useEffect(() => { medir("ERRO_WEB", 1); }, []);
  return (
    <main className="route-paper grid min-h-screen place-items-center p-6">
      <section className="portal-surface max-w-md space-y-4 p-6">
        <h1 className="text-xl font-semibold">Esta tela ficou indisponível</h1>
        <p role="alert">Tente abrir a tela novamente.</p>
        <button type="button" className="action-secondary" onClick={reset}>Tentar novamente</button>
      </section>
    </main>
  );
}
