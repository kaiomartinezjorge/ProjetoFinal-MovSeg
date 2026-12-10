"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { PackageCheck, ShieldCheck, TriangleAlert } from "lucide-react";
import { ConsultaRastreio } from "@/components/ConsultaRastreio";
import { api, ApiError } from "@/lib/api";
import { ETAPAS, formatarRegistro, RESULTADO_CORES, RESULTADOS, STATUS_UNIDADE } from "@/lib/rastreabilidade";
import type { PublicoRastreio } from "@/lib/types";

function HistoricoPublico({ codigo }: { codigo: string }) {
  const [dados, setDados] = useState<PublicoRastreio | null>(null);
  const [erro, setErro] = useState<"naoEncontrado" | "indisponivel" | null>(null);
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    let ativo = true;
    api.rastreioPublico(codigo).then((resultado) => {
      if (ativo) setDados(resultado);
    }).catch((causa: unknown) => {
      if (ativo) setErro(causa instanceof ApiError && causa.status === 404 ? "naoEncontrado" : "indisponivel");
    });
    return () => { ativo = false; };
  }, [codigo, tentativa]);

  if (erro) return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#efccc6] bg-[#fbe9e6] p-4 text-[#993d30]">
      <p role="alert">{erro === "naoEncontrado" ? "Etiqueta não encontrada. Confira o código impresso e faça uma nova consulta." : "A consulta está indisponível. Tente novamente em instantes."}</p>
    {erro === "indisponivel" && <button type="button" onClick={() => { setErro(null); setTentativa((atual) => atual + 1); }} className="text-sm font-semibold underline">Tentar novamente</button>}
    </div>
  );
  if (!dados) return <p role="status" className="portal-surface p-4 text-brand-muted">Consultando o histórico…</p>;

  const ordem = [...dados.marcos].sort((a, b) => a.ordemEtapa - b.ordemEtapa);
  const IntegrityIcon = dados.cadeiaIntegra ? ShieldCheck : TriangleAlert;
  return (
    <section className="portal-surface overflow-hidden" aria-labelledby="consulta-produto">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-brand-warm-line bg-brand-paper p-5 sm:p-6">
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-cream text-brand-copper"><PackageCheck size={21} aria-hidden="true" /></span>
          <div className="min-w-0">
            <p className="font-mono-tech break-all text-sm text-brand-copper">Etiqueta {dados.codigoQr}</p>
            <h2 id="consulta-produto" className="font-headline mt-1 break-words text-2xl font-bold tracking-tight sm:text-3xl">{dados.produtoNome}</h2>
          </div>
        </div>
        <span className="rounded-full bg-brand-tint px-3 py-1.5 text-sm font-semibold">{STATUS_UNIDADE[dados.statusAtual]}</span>
      </div>
      <div className="p-5 sm:p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-headline text-xl font-bold">Etapas registradas</h3>
          {ordem.length > 0 && <span className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-sm font-semibold ${dados.cadeiaIntegra ? "bg-[#e9f6ef] text-[#17634e]" : "bg-[#fbe9e6] text-[#993d30]"}`}><IntegrityIcon size={17} aria-hidden="true" /> {dados.cadeiaIntegra ? "Registros íntegros" : "Divergência nos registros"}</span>}
        </div>
        {ordem.length === 0 ? <p className="text-brand-muted">Ainda não há etapas registradas para este móvel.</p> : (
          <ol>
            {ordem.map((marco) => (
              <li key={marco.etapa} className="relative grid grid-cols-[2.5rem_minmax(0,1fr)] items-start gap-3 pb-4 last:pb-0 [&:not(:last-child)]:after:absolute [&:not(:last-child)]:after:top-10 [&:not(:last-child)]:after:bottom-0 [&:not(:last-child)]:after:left-[1.21875rem] [&:not(:last-child)]:after:border-l [&:not(:last-child)]:after:border-brand-warm-line">
                <span className="font-mono-tech grid size-10 place-items-center rounded-xl border border-brand-warm-line bg-brand-paper text-xs font-semibold text-brand-copper" aria-hidden="true">{String(marco.ordemEtapa).padStart(2, "0")}</span>
                <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-xl bg-brand-fog px-3 py-2.5 sm:px-4">
                  <div className="min-w-0">
                    <h4 className="font-semibold">{ETAPAS[marco.etapa]}</h4>
                    <time dateTime={marco.registradoEm} className="text-sm text-brand-muted">{formatarRegistro(marco.registradoEm)}</time>
                  </div>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${RESULTADO_CORES[marco.resultado]}`}>{RESULTADOS[marco.resultado]}</span>
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}

export default function PassaportePublicoPage() {
  const { codigo } = useParams<{ codigo: string }>();
  return (
    <div className="space-y-4 sm:space-y-6">
      <ConsultaRastreio key={`consulta-${codigo}`} codigoInicial={codigo} />
      <HistoricoPublico key={`historico-${codigo}`} codigo={codigo} />
    </div>
  );
}
