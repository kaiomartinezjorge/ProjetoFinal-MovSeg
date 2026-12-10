"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { QrCode, Search } from "lucide-react";

export function ConsultaRastreio({ codigoInicial = "" }: { codigoInicial?: string }) {
  const [codigo, setCodigo] = useState(codigoInicial);
  const router = useRouter();
  const termo = codigo.trim();
  const valido = Boolean(termo && termo !== "." && termo !== "..");

  return (
    <section aria-labelledby="titulo-consulta" className="route-surface grid items-center gap-5 overflow-hidden rounded-[1.5rem] p-5 sm:gap-7 sm:p-8 md:grid-cols-[1.18fr_minmax(0,1fr)] lg:p-9">
      <div>
        <span className="route-mark"><QrCode size={22} aria-hidden="true" /></span>
        <h1 id="titulo-consulta" className="font-headline mt-4 text-3xl leading-none font-bold tracking-[-.045em] sm:text-5xl">Rastreie seu móvel<span className="text-brand-clay">.</span></h1>
        <p className="mt-3 max-w-sm text-sm text-brand-light sm:text-base">Digite o código impresso ao lado do QR para ver a situação do móvel e as etapas registradas.</p>
      </div>
      <form onSubmit={(event) => {
        event.preventDefault();
        if (valido) router.push(`/rastreio/${encodeURIComponent(termo)}`);
      }} className="grid min-w-0 gap-3 rounded-2xl border border-brand-warm-line bg-brand-paper p-4 text-brand-ink sm:p-5">
        <label className="min-w-0">
          <span className="mb-2 block text-sm font-semibold">Código de rastreio</span>
          <input value={codigo} onChange={(event) => setCodigo(event.target.value)} maxLength={100} required autoCapitalize="characters" spellCheck={false} placeholder="Ex. MOV-SEC-8893-XP" className="form-field font-mono-tech min-h-12 bg-white text-sm" />
        </label>
        <button type="submit" disabled={!valido} className="action-primary">
          <Search size={18} aria-hidden="true" /> Consultar
        </button>
      </form>
    </section>
  );
}
