"use client";

import { Suspense, useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Paginacao, tamanhoPagina } from "@/components/Paginacao";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Camera, CircleAlert, ClipboardList, PackageCheck, Search, TriangleAlert } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { api, getSavedUser } from "@/lib/api";
import { ETAPAS, formatarRegistro, ORIGENS_AVARIA, rotuloOrigem, STATUS_OCORRENCIA } from "@/lib/rastreabilidade";
import type { IndicadoresDashboard, OcorrenciaAvaria, OrigemAvaria, StatusOcorrencia } from "@/lib/types";

const card = "portal-surface";
const control = "form-field text-base";
const button = "action-primary";

export default function OcorrenciasPage() {
  return (
    <AdminShell>
      <Suspense fallback={<p role="status">Carregando assistência técnica…</p>}>
        <AssistenciaTecnica />
      </Suspense>
    </AdminShell>
  );
}

function AssistenciaTecnica() {
  const parametros = useSearchParams();
  const unidadeFiltro = parametros.get("unidade");
  const perfil = getSavedUser()?.perfil;
  const podeVerIndicadores = perfil === "ADMIN" || perfil === "SUPERVISOR_QUALIDADE";
  const podeAnalisar = podeVerIndicadores || perfil === "INSPETOR";
  const [dados, setDados] = useState<{
    indicadores: IndicadoresDashboard | null;
    ocorrencias: OcorrenciaAvaria[];
  } | null>(null);
  const [filtro, setFiltro] = useState("");
  const [pagina, setPagina] = useState(0);
  const requisicao = useRef(0);
  const [selecionada, setSelecionada] = useState<OcorrenciaAvaria | null>(null);
  const [erro, setErro] = useState("");
  const [sucesso, setSucesso] = useState("");
  const [carregando, setCarregando] = useState(true);

  const carregar = useCallback(async () => {
    const atual = ++requisicao.current;
    setErro("");
    setCarregando(true);
    try {
      const [indicadores, ocorrencias] = await Promise.all([
        podeVerIndicadores ? api.indicadores() : Promise.resolve(null),
        api.listarOcorrencias(pagina, tamanhoPagina, filtro.trim(), unidadeFiltro),
      ]);
      if (atual === requisicao.current) setDados({ indicadores, ocorrencias });
    } catch (error) {
      if (atual !== requisicao.current) return;
      setErro(error instanceof Error ? error.message : "Não foi possível carregar a assistência técnica.");
    } finally {
      if (atual === requisicao.current) setCarregando(false);
    }
  }, [podeVerIndicadores, pagina, filtro, unidadeFiltro]);

  useEffect(() => {
    const invalidar = () => { requisicao.current++; };
    const pendente = setTimeout(() => { void carregar(); }, 250);
    return () => { clearTimeout(pendente); invalidar(); };
  }, [carregar]);

  const indicadores = dados?.indicadores;
  const ocorrencias = dados?.ocorrencias ?? [];

  return (
    <div className="flex flex-col gap-6 text-brand-ink">
      <header className="portal-heading">
        <h1 className="font-headline text-3xl font-bold tracking-tight md:text-4xl">Assistência técnica</h1>
        <p className="mt-1 text-brand-muted">Acompanhe os chamados e consulte as conclusões da análise técnica.</p>
      </header>

      {erro && <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg bg-[#fbece7] p-4 text-[#873b2e]">
        {erro}
        <button type="button" onClick={() => void carregar()} className="font-semibold underline underline-offset-2">Tentar novamente</button>
      </div>}
      {sucesso && <p role="status" className="rounded-lg bg-[#e7f3e9] p-4 text-[#245843]">{sucesso}</p>}
      {carregando && !dados && <p role="status" className={`${card} p-5 text-brand-muted`}>Carregando assistência técnica…</p>}

      {indicadores && (
        <>
          <section aria-labelledby="resumo-geral">
            <h2 id="resumo-geral" className="mb-3 text-sm font-semibold text-brand-muted">Resumo geral · Todos os registros</h2>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <Metrica icone={ClipboardList} titulo="Chamados pendentes" valor={indicadores.ocorrenciasAbertas + indicadores.ocorrenciasEmAnalise}
                detalhe={`${indicadores.ocorrenciasAbertas.toLocaleString("pt-BR")} aguardando análise · ${indicadores.ocorrenciasEmAnalise.toLocaleString("pt-BR")} em análise`} />
              <Metrica icone={TriangleAlert} titulo="Móveis com alerta de avaria" valor={indicadores.unidadesAvariadas}
                detalhe={`Em ${indicadores.totalUnidades.toLocaleString("pt-BR")} móveis cadastrados, com base na situação atual.`} />
              <Metrica icone={PackageCheck} titulo="Entregas registradas" valor={indicadores.unidadesEntregues}
                detalhe="Inclui entregas com alerta de avaria." />
              <Metrica icone={Camera} titulo="Arquivos anexados" valor={indicadores.totalEvidenciasMidia}
                detalhe="Fotos, vídeos e outros anexos." />
            </div>
          </section>
          <details className={`${card} p-5`}>
            <summary className="cursor-pointer font-semibold">Ocorrências por categoria</summary>
            <p className="mt-2 max-w-3xl text-sm text-brand-muted">Os gráficos contam chamados de todas as situações. Um móvel pode aparecer em mais de um chamado. A transportadora é a cadastrada na unidade.</p>
            <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              <GraficoBarras titulo="Origem no parecer" itens={indicadores.avariasPorOrigem.map((item) => ({
                ...item, chave: item.chave === "SEM_PARECER" ? "Aguardando parecer" : ORIGENS_AVARIA[item.chave as OrigemAvaria] ?? item.chave,
              }))} />
              <GraficoBarras titulo="Linha de produto" itens={indicadores.avariasPorLinhaProduto} />
              <GraficoBarras titulo="Tipo informado" itens={indicadores.avariasPorTipo} />
              {indicadores.avariasPorCliente && <GraficoBarras titulo="Cliente identificado" itens={indicadores.avariasPorCliente} />}
              {indicadores.avariasPorTransportadora && <GraficoBarras titulo="Transportadora" itens={indicadores.avariasPorTransportadora} />}
              <GraficoBarras titulo="Móveis por transportadora" itens={indicadores.unidadesPorTransportadora} unidade="móveis" />
            </div>
          </details>
        </>
      )}

      {dados && (
        <div className={selecionada ? "grid items-start gap-4 xl:grid-cols-[minmax(0,1.3fr)_minmax(330px,1fr)]" : "grid gap-4"}>
          <section className={`${card} min-w-0 p-4 sm:p-5`} aria-labelledby="chamados">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 id="chamados" className="font-headline text-xl font-bold">Chamados ({ocorrencias.length})</h2>
              {unidadeFiltro && <Link className="text-sm font-semibold text-brand-steel underline underline-offset-4" href="/ocorrencias">Ver todas as unidades</Link>}
            </div>
            <label className="relative mb-4 block">
              <span className="sr-only">Filtrar chamados</span>
              <Search size={18} className="pointer-events-none absolute left-3 top-3.5 text-brand-muted" />
              <input type="search" maxLength={120} className={`${control} pl-10`} value={filtro} onChange={(event) => { setFiltro(event.target.value); setPagina(0); setCarregando(true); }} placeholder="Filtrar por etiqueta, produto ou situação" />
            </label>
            <Paginacao lista="chamados" pagina={pagina} quantidade={ocorrencias.length} ocupado={carregando}
              mudar={(nova) => { setCarregando(true); setPagina(nova); }} />
            {carregando && <p role="status">Atualizando chamados…</p>}
            {ocorrencias.length === 0 ? <p className="rounded-lg bg-brand-fog p-4 text-brand-muted">Nenhum chamado encontrado.</p> : (
              <ul className="divide-y divide-brand-line">
                {ocorrencias.map((oc) => (
                  <li key={oc.id} className="flex flex-wrap items-start justify-between gap-4 py-4">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-sm">
                        <span className="rounded-full bg-brand-tint px-2.5 py-1 text-xs font-semibold text-brand-navy">{STATUS_OCORRENCIA[oc.statusChamado]}</span>
                        <span className="break-all text-brand-muted">{oc.unidadeCodigoQr}</span>
                      </div>
                      <h3 className="mt-2 text-lg font-semibold">{oc.produtoNome} · {oc.tipoAvaria}</h3>
                      <p className="mt-1 break-words text-sm text-brand-muted">{oc.descricaoAvaria}</p>
                      <dl className="mt-3 grid gap-x-5 gap-y-1 text-sm sm:grid-cols-2">
                        <div><dt className="text-brand-muted">Etapa de detecção</dt><dd className="font-semibold">{ETAPAS[oc.etapaDeteccao] ?? "Registro manual"}</dd></div>
                        <div><dt className="text-brand-muted">Origem no parecer</dt><dd className="font-semibold">{rotuloOrigem(oc)}</dd></div>
                      </dl>
                      <p className="mt-2 text-sm text-brand-muted">Abertura · <time dateTime={oc.abertoEm}>{formatarRegistro(oc.abertoEm)}</time></p>
                      {oc.parecerTecnico && <p className="mt-2 break-words text-sm"><strong>Parecer técnico</strong> · {oc.parecerTecnico}</p>}
                      <Link href={`/painel?unidade=${encodeURIComponent(oc.unidadeMovelId)}`} className="mt-3 inline-block text-sm font-semibold text-brand-steel underline underline-offset-4">Ver histórico da unidade</Link>
                    </div>
                    {podeAnalisar && ["ABERTO", "EM_ANALISE"].includes(oc.statusChamado) && <button type="button" disabled={carregando} className={button} onClick={() => { setSelecionada(oc); setSucesso(""); }}>
                      {oc.parecerTecnico ? "Revisar parecer" : "Analisar chamado"}
                    </button>}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {selecionada && <FormularioParecer
            key={selecionada.id}
            ocorrencia={selecionada}
            onClose={() => setSelecionada(null)}
            onSave={() => {
              setSucesso(`Parecer registrado para ${selecionada.unidadeCodigoQr}.`);
              setSelecionada(null);
              void carregar();
            }}
          />}
        </div>
      )}
    </div>
  );
}

function FormularioParecer({ ocorrencia, onClose, onSave }: { ocorrencia: OcorrenciaAvaria; onClose: () => void; onSave: () => void }) {
  const [decisao, setDecisao] = useState<StatusOcorrencia>(ocorrencia.statusChamado === "ABERTO" ? "EM_ANALISE" : ocorrencia.statusChamado);
  const [origem, setOrigem] = useState<OrigemAvaria>(ocorrencia.parecerTecnico ? ocorrencia.etapaResponsavelApurada : "INDETERMINADA");
  const [parecer, setParecer] = useState(ocorrencia.parecerTecnico ?? "");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");

  async function salvar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (enviando || !parecer.trim()) return;
    setEnviando(true);
    setErro("");
    try {
      await api.analisarOcorrencia(ocorrencia.id, {
        statusChamado: decisao,
        etapaResponsavelApurada: origem,
        parecerTecnico: parecer.trim(),
      });
      onSave();
    } catch (error) {
      setErro(error instanceof Error ? error.message : "Não foi possível registrar o parecer.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form onSubmit={salvar} aria-busy={enviando} className={`${card} grid gap-4 p-5 xl:sticky xl:top-20`}>
      <div>
        <h2 className="font-headline text-xl font-bold">Parecer técnico</h2>
        <p className="mt-1 text-sm text-brand-muted">{ocorrencia.unidadeCodigoQr}</p>
      </div>
      <label className="grid gap-1.5 text-sm font-semibold">Origem apurada
        <select value={origem} onChange={(event) => setOrigem(event.target.value as OrigemAvaria)} className={control}>
          {Object.entries(ORIGENS_AVARIA).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <label className="grid gap-1.5 text-sm font-semibold">Situação do chamado
        <select value={decisao} onChange={(event) => setDecisao(event.target.value as StatusOcorrencia)} className={control}>
          {Object.entries(STATUS_OCORRENCIA).filter(([value]) => value !== "ABERTO").map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <label className="grid gap-1.5 text-sm font-semibold">Conclusão e evidências consultadas
        <textarea rows={4} value={parecer} onChange={(event) => setParecer(event.target.value)} required className={`${control} py-2 font-normal`} />
      </label>
      {erro && <p role="alert" className="flex items-center gap-2 rounded-lg bg-[#fbece7] p-3 text-sm text-[#873b2e]"><CircleAlert size={17} className="shrink-0" /> {erro}</p>}
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={enviando || !parecer.trim()} className={button}>{enviando ? "Salvando…" : "Salvar parecer"}</button>
        <button type="button" onClick={onClose} disabled={enviando} className="min-h-11 px-3 text-sm font-semibold text-brand-muted">Cancelar</button>
      </div>
    </form>
  );
}

function Metrica({ icone: Icone, titulo, valor, detalhe }: { icone: typeof Camera; titulo: string; valor: number; detalhe?: string }) {
  return (
    <div className={`${card} flex items-start justify-between gap-3 p-5`}>
      <div>
        <p className="text-sm font-medium text-brand-muted">{titulo}</p>
        <p className="font-headline mt-1 text-3xl font-bold">{valor.toLocaleString("pt-BR")}</p>
        {detalhe && <p className="mt-1 text-sm text-brand-muted">{detalhe}</p>}
      </div>
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-cream text-brand-copper"><Icone size={18} aria-hidden="true" /></span>
    </div>
  );
}

function GraficoBarras({ titulo, itens, unidade = "chamados" }: { titulo: string; itens: { chave: string; total: number }[]; unidade?: string }) {
  const maximo = Math.max(1, ...itens.map((item) => item.total));
  return (
    <figure className="rounded-lg border border-brand-line p-4">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-1.5 font-semibold">{titulo}<span className="text-xs font-medium text-brand-muted">{unidade}</span></figcaption>
      {itens.length === 0 ? <p className="mt-2 text-sm text-brand-muted">Sem registros.</p> : (
        <ul className="mt-3 flex max-h-64 flex-col gap-3 overflow-auto">
          {itens.map((item) => (
            <li key={item.chave}>
              <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
                <span className="break-words">{item.chave}</span><strong>{item.total.toLocaleString("pt-BR")}</strong>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-brand-tint" aria-hidden="true">
                <div className="h-full rounded-full bg-brand-copper" style={{ width: `${item.total / maximo * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </figure>
  );
}
