"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { ArrowUpRight, CheckCircle2, ChevronDown, Copy, RefreshCw, ShieldAlert, ShieldCheck } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { Paginacao, tamanhoPagina } from "@/components/Paginacao";
import { api } from "@/lib/api";
import { ETAPAS, formatarRegistro } from "@/lib/rastreabilidade";
import type { AuditoriaLedger, UnidadeResumo } from "@/lib/types";

const card = "portal-surface min-w-0";

function AuditoriaLedger() {
  const unidadeInicial = useSearchParams().get("unidade");
  const [unidades, setUnidades] = useState<UnidadeResumo[]>([]);
  const [selecao, setSelecao] = useState<string | null>(null);
  const [auditoria, setAuditoria] = useState<AuditoriaLedger | null>(null);
  const [validando, setValidando] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [erroLista, setErroLista] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [revisao, setRevisao] = useState(0);
  const [pagina, setPagina] = useState(0);
  const [quantidade, setQuantidade] = useState(0);
  const inicial = pagina === 0 ? unidadeInicial : null;
  const id = selecao ?? inicial ?? unidades[0]?.id;
  const unidade = unidades.find((item) => item.id === id);
  const selectedId = unidade?.id;

  useEffect(() => {
    let ativo = true;
    api.listarUnidades(undefined, pagina, tamanhoPagina).then(async (lista) => {
      if (!ativo) return;
      setQuantidade(lista.length);
      setUnidades(lista);
      if (inicial && !lista.some((item) => item.id === inicial) && /^[a-f0-9-]{36}$/i.test(inicial)) {
        const timeline = await api.buscarTimeline(inicial);
        if (ativo) setUnidades([timeline.unidade, ...lista]);
      }
    }).catch(() => {
      if (ativo) setErroLista("Não foi possível carregar as unidades.");
    }).finally(() => {
      if (ativo) setCarregando(false);
    });
    return () => { ativo = false; };
  }, [pagina, inicial]);

  useEffect(() => {
    if (!selectedId) return;
    let ativo = true;
    queueMicrotask(() => {
      if (!ativo) return;
      setValidando(true);
      setErro(null);
      setAuditoria(null);
    });
    api.revalidarLedger(selectedId).then((resultado) => {
      if (ativo) setAuditoria(resultado);
    }).catch(() => {
      if (ativo) setErro("Não foi possível verificar os registros desta unidade.");
    }).finally(() => {
      if (ativo) setValidando(false);
    });
    return () => { ativo = false; };
  }, [selectedId, revisao]);

  return (
    <div className="space-y-5 sm:space-y-6">
      <header className="portal-heading">
        <h1 className="font-headline text-3xl font-bold tracking-tight sm:text-4xl">Auditoria de registros</h1>
        <p className="mt-1.5 max-w-2xl text-brand-muted">O MovSeg recalcula os códigos SHA-256 de cada etapa e verifica a ligação entre os registros.</p>
      </header>

      <div className={`${card} flex flex-wrap items-end gap-3 p-4 sm:p-5`}>
        <label className="grid min-w-0 flex-[1_1_16rem] gap-1.5 text-sm font-semibold sm:max-w-xl">
          Unidade pela etiqueta
          <select value={selectedId ?? ""} disabled={unidades.length === 0} onChange={(event) => { setSelecao(event.target.value); setErro(null); }}
            className="form-field text-base font-normal">
            {!selectedId && <option value="" disabled>Selecione a unidade</option>}
            {unidades.map((item) => <option key={item.id} value={item.id}>{item.codigoQr} · {item.produto.nome}</option>)}
          </select>
        </label>
        <Paginacao pagina={pagina} quantidade={quantidade} ocupado={carregando}
          mudar={(nova) => {
            setSelecao(null); setErro(null); setErroLista(null);
            setUnidades([]); setCarregando(true); setPagina(nova);
          }} />
        <button type="button" onClick={() => setRevisao((atual) => atual + 1)} disabled={validando || !selectedId}
          className="action-primary">
          <RefreshCw size={16} aria-hidden="true" /> {validando ? "Verificando…" : "Verificar registros"}
        </button>
      </div>

      {(erroLista || erro) && <p role="alert" className="rounded-md bg-[#fbe9e6] p-4 text-[#993d30]">{erroLista || erro}</p>}
      {carregando && <p role="status" className="text-brand-muted">Carregando unidades…</p>}
      {validando && selectedId && <p role="status" className="text-brand-muted">Verificando o histórico da unidade…</p>}
      {!carregando && !erroLista && !selectedId && <p className="text-brand-muted">{id ? "A unidade solicitada não foi encontrada." : "Nenhuma unidade cadastrada."}</p>}
      {unidade && auditoria && auditoria.unidadeId === unidade.id && <ResultadoAuditoria key={unidade.id} unidade={unidade} auditoria={auditoria} />}
    </div>
  );
}

function ResultadoAuditoria({ unidade, auditoria }: { unidade: UnidadeResumo; auditoria: AuditoriaLedger }) {
  const [mensagemCopia, setMensagemCopia] = useState("");
  const [mensagemMidias, setMensagemMidias] = useState("");
  const [checandoMidias, setChecandoMidias] = useState(false);
  const comRegistros = auditoria.totalMarcos > 0;
  const entregaLegada = unidade.statusAtual === "ENTREGUE" && auditoria.blocos.every((bloco) => bloco.etapa !== "POS_ENTREGA");
  const totalEtapas = Object.keys(ETAPAS).length - (entregaLegada ? 1 : 0);
  const IntegrityIcon = auditoria.cadeiaIntegra ? ShieldCheck : ShieldAlert;
  const publicPath = `/rastreio/${encodeURIComponent(auditoria.codigoQr)}`;
  const publicUrl = `${window.location.origin}${publicPath}`;

  async function copiar() {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setMensagemCopia("Link copiado.");
    } catch {
      setMensagemCopia("Não foi possível copiar. Abra a consulta e copie o endereço pelo navegador.");
    }
  }

  async function verificarArquivos() {
    setChecandoMidias(true);
    setMensagemMidias("");
    try {
      const resultado = await api.verificarEvidencias(unidade.id);
      setMensagemMidias(`${resultado.integras} de ${resultado.total} arquivos íntegros. ${resultado.indisponiveis.length} indisponíveis e ${resultado.divergentes.length} com divergência.`);
    } catch (erro) {
      setMensagemMidias(erro instanceof Error ? erro.message : "A verificação dos arquivos falhou.");
    } finally {
      setChecandoMidias(false);
    }
  }

  return (
    <>
      <section aria-labelledby="resultado-auditoria" className="route-surface rounded-[1.25rem] p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <span className="route-mark"><IntegrityIcon size={21} aria-hidden="true" /></span>
          <div className="min-w-0">
            <h2 id="resultado-auditoria" className="font-headline text-2xl font-bold">
              {comRegistros ? auditoria.cadeiaIntegra ? "Registros íntegros" : "Divergência nos registros" : "Nenhuma etapa registrada"}
            </h2>
            <p className="mt-1 text-sm text-brand-light">
              {comRegistros ? auditoria.cadeiaIntegra ? "Os códigos recalculados e o vínculo entre os registros conferem." : "Confira as etapas sinalizadas abaixo." : "A verificação começa no primeiro registro da unidade."}
            </p>
          </div>
        </div>
        <dl className="mt-5 grid gap-4 border-t border-dashed border-white/25 pt-4 sm:grid-cols-2">
          <div><dt className="text-sm text-brand-light">Etapas registradas</dt><dd className="font-headline text-2xl font-bold">{auditoria.totalMarcos} de {totalEtapas}</dd></div>
          <div><dt className="text-sm text-brand-light">Arquivos vinculados às etapas</dt><dd className="font-headline text-2xl font-bold">{auditoria.totalEvidencias}</dd></div>
        </dl>
      </section>

      <section className={`${card} space-y-2 p-4`} aria-label="Integridade dos arquivos">
        <button type="button" className="action-secondary" disabled={checandoMidias || auditoria.totalEvidencias === 0}
          onClick={verificarArquivos}>{checandoMidias ? "Verificando arquivos…" : "Verificar os arquivos de evidência"}</button>
        {mensagemMidias && <p role="status">{mensagemMidias}</p>}
      </section>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.8fr)_minmax(15rem,1fr)]">
        <section aria-labelledby="etapas-auditoria" className={`${card} p-5 sm:p-6`}>
          <h2 id="etapas-auditoria" className="font-headline text-xl font-bold">Verificação por etapa</h2>
          {comRegistros ? (
            <>
              <p className="mt-1 text-sm text-brand-muted">Ao abrir um anexo no histórico da unidade, o MovSeg confere o código do arquivo.</p>
              <ol className="mt-4 divide-y divide-brand-warm-line">
                {auditoria.blocos.map((bloco) => {
                  const Icone = bloco.encadeamentoValido ? CheckCircle2 : ShieldAlert;
                  return (
                    <li key={bloco.marcoId}>
                      <details className="group py-3">
                        <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 rounded-sm focus-visible:outline-2 focus-visible:outline-brand-steel">
                          <span className="flex min-w-0 items-center gap-2.5">
                            <span className="font-mono-tech grid size-8 shrink-0 place-items-center rounded-full bg-brand-paper text-xs text-brand-copper" aria-hidden="true">{String(bloco.sequencia).padStart(2, "0")}</span>
                            <strong>{ETAPAS[bloco.etapa] ?? bloco.etapa}</strong>
                          </span>
                          <span className={`inline-flex items-center gap-1.5 text-sm font-semibold ${bloco.encadeamentoValido ? "text-[#17634e]" : "text-[#993d30]"}`}>
                            <Icone size={16} aria-hidden="true" /> {bloco.encadeamentoValido ? "Confere" : "Divergência"}
                            <ChevronDown size={16} className="text-brand-muted group-open:rotate-180" aria-hidden="true" />
                          </span>
                        </summary>
                        <dl className="mt-3 grid gap-2 rounded-md bg-brand-fog p-3 text-sm">
                          <div><dt className="text-brand-muted">Código registrado</dt><dd className="font-mono-tech break-all text-xs">{bloco.hashArmazenado}</dd></div>
                          {!bloco.encadeamentoValido && <div><dt className="text-brand-muted">Código recalculado</dt><dd className="font-mono-tech break-all text-xs">{bloco.hashRecalculado}</dd></div>}
                          <div><dt className="text-brand-muted">Código anterior</dt><dd className="font-mono-tech break-all text-xs">{bloco.sequencia === 1 ? "Início do histórico" : bloco.hashAnterior}</dd></div>
                          <div className="text-brand-muted"><dt className="sr-only">Responsável e horário</dt><dd>{bloco.responsavel} · <time dateTime={bloco.registradoEm}>{formatarRegistro(bloco.registradoEm)}</time></dd></div>
                        </dl>
                      </details>
                    </li>
                  );
                })}
              </ol>
              <details className="mt-3 border-t border-dashed border-brand-warm-line pt-3 text-sm">
                <summary className="cursor-pointer font-semibold">Código de resumo do histórico (raiz de Merkle)</summary>
                <p className="mt-2 text-brand-muted">Identificador calculado a partir dos códigos de todas as etapas registradas.</p>
                <p className="font-mono-tech mt-1 break-all text-xs">{auditoria.merkleRoot}</p>
              </details>
            </>
          ) : <p className="mt-2 text-sm text-brand-muted">As etapas aparecerão aqui assim que forem registradas.</p>}
        </section>

        <section aria-labelledby="consulta-auditoria" className={`${card} space-y-4 p-5 sm:p-6`}>
          <div>
            <h2 id="consulta-auditoria" className="font-headline text-xl font-bold">Consulta pública</h2>
            <p className="mt-1 text-sm text-brand-muted">Compartilhe a situação, as etapas e os horários com o cliente. Fotos, vídeos e observações ficam no portal da equipe.</p>
          </div>
          <div className="grid justify-items-center gap-2 rounded-md border border-dashed border-brand-warm-line bg-brand-paper p-4">
            <QRCodeSVG value={publicUrl} size={144} marginSize={4} fgColor="#0d1321" title="QR Code da consulta pública" />
            <p className="font-mono-tech break-all text-center text-xs font-semibold text-brand-copper">{auditoria.codigoQr}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href={publicPath} className="action-primary">Abrir consulta <ArrowUpRight size={15} aria-hidden="true" /></Link>
            <button type="button" onClick={copiar} className="action-secondary"><Copy size={15} aria-hidden="true" /> Copiar link</button>
          </div>
          {mensagemCopia && <p role="status" className="text-sm text-brand-muted">{mensagemCopia}</p>}
        </section>
      </div>
    </>
  );
}

export default function AuditoriaPage() {
  return (
    <AdminShell>
      <Suspense fallback={<p role="status">Carregando auditoria…</p>}>
        <AuditoriaLedger />
      </Suspense>
    </AdminShell>
  );
}
