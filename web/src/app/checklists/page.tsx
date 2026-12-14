"use client";

import React, { useEffect, useState } from "react";
import { CheckSquare, ClipboardCheck, Plus, Trash2 } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { Paginacao, tamanhoPagina } from "@/components/Paginacao";
import { api, getSavedUser } from "@/lib/api";
import type { ChecklistItem, Produto } from "@/lib/types";

export default function ChecklistsPage() {
  return <AdminShell><Checklists /></AdminShell>;
}

function Checklists() {
  const podeEditar = ["ADMIN", "SUPERVISOR_QUALIDADE", "INSPETOR"].includes(getSavedUser()?.perfil ?? "");
  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [items, setItems] = useState<ChecklistItem[]>([]);
  const [novoCodigo, setNovoCodigo] = useState("");
  const [novaCategoria, setNovaCategoria] = useState("Estrutural & Usinagem");
  const [novoItem, setNovoItem] = useState("");
  const [novoCriterio, setNovoCriterio] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [pagina, setPagina] = useState(0);

  useEffect(() => {
    let ativo = true;
    api.listarProdutos(pagina, tamanhoPagina).then((lista) => {
      if (!ativo) return;
      setProdutos(lista);
      if (lista.length > 0) {
        setSelectedId(lista[0].id);
        setItems(lista[0].checklistPadrao || []);
      }
    }).catch(() => { if (ativo) setErro("Não foi possível carregar o catálogo. Recarregue a página."); })
      .finally(() => { if (ativo) setCarregando(false); });
    return () => { ativo = false; };
  }, [pagina]);

  const produtoAtual = produtos.find((p) => p.id === selectedId);

  function selecionarProduto(p: Produto) {
    setSelectedId(p.id);
    setItems(p.checklistPadrao || []);
    setMsg(null);
  }

  function adicionarItem(e: React.FormEvent) {
    e.preventDefault();
    if (!podeEditar || salvando) return;
    if (!novoItem.trim() || !novaCategoria.trim() || !novoCriterio.trim() || items.length >= 50) {
      setErro("Preencha os campos obrigatórios e use até 50 itens.");
      return;
    }
    const codigos = new Set(items.map((item) => item.codigo.toUpperCase()));
    let indice = 1;
    while (codigos.has(`CHK-${String(indice).padStart(2, "0")}`)) indice++;
    const codigo = novoCodigo.trim() || `CHK-${String(indice).padStart(2, "0")}`;
    if (codigos.has(codigo.toUpperCase())) {
      setErro("Código repetido no checklist.");
      return;
    }
    setErro(null);
    setMsg(null);
    setItems((prev) => [
      ...prev,
      {
        codigo,
        categoria: novaCategoria.trim(),
        item: novoItem.trim(),
        criterio: novoCriterio.trim() || "Conforme padrão técnico",
      },
    ]);
    setNovoCodigo("");
    setNovoItem("");
    setNovoCriterio("");
  }

  function removerItem(idx: number) {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  }

  async function salvarChecklist() {
    if (!podeEditar || !produtoAtual || salvando) return;
    setSalvando(true);
    setErro(null);
    setMsg(null);
    try {
      const atualizado = await api.atualizarChecklistProduto(produtoAtual.id, items);
      setProdutos((prev) => prev.map((p) => (p.id === atualizado.id ? atualizado : p)));
      setMsg(`Checklist de ${atualizado.nome} salvo.`);
    } catch (causa) {
      setErro(causa instanceof Error ? causa.message : "Não foi possível salvar o checklist.");
    } finally {
      setSalvando(false);
    }
  }

  return (
      <div className="flex flex-col gap-6">
        <div className="space-y-4">
          <div className="portal-heading">
            <h1 className="font-headline font-bold">Checklists de qualidade</h1>
          </div>
          <div className="portal-surface flex flex-wrap gap-2 p-3 sm:p-4">
            {produtos.map((p) => (
              <button
                key={p.id}
                disabled={salvando}
                onClick={() => selecionarProduto(p)}
                aria-pressed={selectedId === p.id}
                className={`${selectedId === p.id ? "action-primary" : "action-secondary"} min-w-0 max-w-full text-left [overflow-wrap:anywhere]`}
              >
                {p.sku} • {p.nome}
              </button>
            ))}
          </div>
        </div>

        {msg && (
          <div role="status" className="rounded-xl border border-[#b9dacf] bg-[#e9f6ef] p-3 text-sm text-[#17634e]">
            {msg}
          </div>
        )}
        {erro && <p role="alert" className="text-sm text-[#993d30]">{erro}</p>}
        {carregando && <p role="status">Carregando catálogo…</p>}
        <Paginacao lista="produtos" pagina={pagina} quantidade={produtos.length} ocupado={carregando || salvando}
          mudar={(nova) => {
            setProdutos([]); setSelectedId(""); setItems([]); setCarregando(true);
            setErro(null); setMsg(null); setPagina(nova);
          }} />
        {!carregando && produtos.length === 0 && !erro && <p>Nenhum produto nesta página.</p>}

        {produtoAtual && (
          <div className="grid items-start gap-4 xl:grid-cols-12">
            <div className="portal-surface flex min-w-0 flex-col gap-4 p-4 sm:p-6 xl:col-span-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-headline text-lg font-bold text-brand-ink">
                    Quesitos de Inspeção ({items.length})
                  </h2>
                  <p className="text-xs text-brand-muted">
                    {produtoAtual.linhaProducao} • SKU {produtoAtual.sku}
                  </p>
                </div>
                <button
                  onClick={salvarChecklist}
                  hidden={!podeEditar}
                  disabled={salvando}
                  className="action-primary"
                >
                  <ClipboardCheck className="w-4 h-4" />
                  Salvar checklist
                </button>
              </div>

              <div className="flex flex-col gap-2.5">
                {items.map((item, idx) => (
                  <div
                    key={`${item.codigo}-${idx}`}
                    className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-brand-line bg-brand-fog p-3 sm:p-4"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <CheckSquare className="size-5 shrink-0 text-brand-copper" />
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono-tech text-[11px] font-bold text-brand-navy">
                            {item.codigo}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-white font-mono-tech text-[10px] text-brand-muted">
                            {item.categoria}
                          </span>
                        </div>
                        <p className="font-semibold text-sm text-brand-ink mt-0.5">
                          {item.item}
                        </p>
                        <p className="text-xs text-brand-muted">
                          Critério: {item.criterio}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => removerItem(idx)}
                      hidden={!podeEditar}
                      disabled={salvando}
                      aria-label={`Remover item ${item.codigo}`}
                      className="action-secondary size-11 shrink-0 px-0 text-[#993d30]"
                      title="Remover item"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {podeEditar && <form
              onSubmit={adicionarItem}
              className="portal-surface flex min-w-0 flex-col gap-3 p-4 sm:p-6 xl:col-span-4"
            >
              <h3 className="font-headline text-lg font-bold text-brand-ink flex items-center gap-2">
                <Plus className="w-5 h-5 text-brand-steel" />
                Adicionar item
              </h3>
              <label htmlFor="checklist-codigo" className="text-sm font-semibold">Código</label>
              <input
                id="checklist-codigo"
                maxLength={60}
                value={novoCodigo}
                onChange={(e) => setNovoCodigo(e.target.value)}
                placeholder="Código (ex: CHK-05)"
                className="form-field font-mono-tech text-sm"
              />
              <label htmlFor="checklist-categoria" className="text-sm font-semibold">Categoria</label>
              <input
                id="checklist-categoria"
                maxLength={100}
                value={novaCategoria}
                onChange={(e) => setNovaCategoria(e.target.value)}
                placeholder="Categoria"
                required
                className="form-field text-sm"
              />
              <label htmlFor="checklist-item" className="text-sm font-semibold">Descrição da verificação</label>
              <input
                id="checklist-item"
                maxLength={500}
                value={novoItem}
                onChange={(e) => setNovoItem(e.target.value)}
                placeholder="Descrição da verificação"
                required
                className="form-field text-sm"
              />
              <label htmlFor="checklist-criterio" className="text-sm font-semibold">Critério de aprovação</label>
              <input
                id="checklist-criterio"
                maxLength={500}
                value={novoCriterio}
                onChange={(e) => setNovoCriterio(e.target.value)}
                placeholder="Critério de aprovação"
                required
                className="form-field text-sm"
              />
              <button
                type="submit"
                disabled={salvando || items.length >= 50}
                className="action-primary"
              >
                Incluir na lista
              </button>
            </form>}
          </div>
        )}
      </div>
  );
}
