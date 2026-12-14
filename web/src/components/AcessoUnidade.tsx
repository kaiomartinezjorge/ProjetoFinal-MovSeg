"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { Usuario } from "@/lib/types";
import { Paginacao, tamanhoPagina } from "./Paginacao";

export function AcessoUnidade({ unidadeId }: { unidadeId: string }) {
  const [aberto, setAberto] = useState(false);
  const [pagina, setPagina] = useState(0);
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [id, setId] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [mensagem, setMensagem] = useState("");
  const [erro, setErro] = useState("");
  useEffect(() => {
    if (!aberto) return;
    let ativo = true;
    api.listarUsuarios(pagina, tamanhoPagina).then((lista) => {
      if (ativo) setUsuarios(lista);
    }).catch(() => {
      if (ativo) setErro("Não foi possível carregar a equipe. Feche e reabra a lista.");
    });
    return () => { ativo = false; };
  }, [aberto, pagina]);

  async function alterar(conceder: boolean) {
    if (!id || enviando) return;
    setEnviando(true);
    setMensagem("");
    setErro("");
    try {
      await api.alterarAcesso(unidadeId, id, conceder);
      setMensagem(conceder ? "Acesso concedido para esta unidade." : "Acesso revogado para esta unidade.");
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível alterar o acesso.");
    } finally {
      setEnviando(false);
    }
  }
  return (
    <details className="portal-surface no-print p-5" onToggle={(event) => {
      setAberto(event.currentTarget.open);
      setErro(""); setMensagem(""); setId(""); setUsuarios([]);
    }}>
      <summary className="cursor-pointer font-semibold">Gerenciar acesso a esta unidade</summary>
      <div className="mt-3 grid gap-3">
        <p>Administração e supervisão de qualidade já têm acesso a todas as unidades.</p>
        <label>Conta de trabalho
          <select className="form-field" disabled={enviando} value={id} onChange={(event) => {
            setId(event.target.value); setMensagem(""); setErro("");
          }}>
            <option value="">Selecione uma conta</option>
            {usuarios.filter((u) => !["ADMIN", "SUPERVISOR_QUALIDADE"].includes(u.perfil)).map((u) =>
              <option key={u.id} value={u.id}>{u.nome} · {u.matriculaOuClientId}{u.ativo ? "" : " (inativa)"}</option>)}
          </select>
        </label>
        <Paginacao lista="contas" pagina={pagina} quantidade={usuarios.length} ocupado={enviando}
          mudar={(p) => { setId(""); setUsuarios([]); setPagina(p); setMensagem(""); setErro(""); }} />
        <div className="flex flex-wrap gap-2">
          <button type="button" className="action-primary" disabled={enviando || !usuarios.some((u) => u.id === id && u.ativo)}
            onClick={() => void alterar(true)}>Conceder acesso</button>
          <button type="button" className="action-secondary" disabled={enviando || !id}
            onClick={() => void alterar(false)}>Revogar acesso</button>
        </div>
        {mensagem && <p role="status">{mensagem}</p>}
        {erro && <p role="alert">{erro}</p>}
      </div>
    </details>
  );
}
