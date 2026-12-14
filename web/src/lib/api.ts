import type {
  AuditoriaLedger,
  ChecklistItem,
  EtapaRastreabilidade,
  IndicadoresDashboard,
  OcorrenciaAvaria,
  OrigemAvaria,
  Produto,
  PublicoRastreio,
  ResultadoMarco,
  StatusOcorrencia,
  TimelineUnidade,
  UnidadeResumo,
  Usuario,
} from "./types";

let usuarioAtual: Usuario | null = null;
let renovando: Promise<boolean> | undefined;

export function getSavedUser(): Usuario | null {
  return usuarioAtual;
}

export function saveSession(usuario: Usuario) {
  usuarioAtual = usuario;
}

export function limparSessaoLegada() {
  try {
    localStorage.removeItem("movseg_admin_token");
    localStorage.removeItem("movseg_admin_user");
  } catch {
    // Alguns navegadores restringem o armazenamento local.
  }
}

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export async function fetchApi(path: string, init?: RequestInit, authenticated = true): Promise<Response> {
  const demorada = init?.body instanceof FormData || path.endsWith("/verificar-evidencias");
  const timeout = AbortSignal.timeout(demorada ? 300_000 : 30_000);
  const signal = init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout;
  const options = { ...init, signal, cache: "no-store" as const, credentials: "same-origin" as const };
  try {
    let response = await fetch(path, options);
    if (authenticated && response.status === 401 && await renovarSessao()) {
      response = await fetch(path, options);
    }
    if (authenticated && response.status === 401) {
      usuarioAtual = null;
      window.dispatchEvent(new Event("movseg-sessao-expirada"));
    }
    return response;
  } catch (error) {
    if ((error instanceof TypeError || timeout.aborted) && !init?.signal?.aborted) {
      throw new ApiError("Não foi possível conectar à API do MovSeg. Tente novamente em instantes.", 0);
    }
    throw error;
  }
}

function renovarSessao() {
  if (!renovando) {
    const tentar = async () => {
      const atual = await fetchApi("/api/v1/auth/me", undefined, false);
      if (atual.ok) return true;
      const nova = await fetchApi("/api/v1/auth/refresh", { method: "POST" }, false);
      if (!nova.ok && nova.status !== 401) throw new ApiError("Não foi possível renovar a sessão.", nova.status);
      return nova.ok;
    };
    renovando = (async () => {
      try {
        return await (navigator.locks ? navigator.locks.request("movseg-sessao", tentar) : tentar());
      } finally {
        renovando = undefined;
      }
    })();
  }
  return renovando;
}

async function request<T>(path: string, init?: RequestInit, authenticated = true): Promise<T> {
  const headers = new Headers(init?.headers);
  if (init?.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetchApi(path, {
    ...init,
    headers,
  }, authenticated);

  if (!res.ok) {
    let msg = `Erro HTTP ${res.status}`;
    try {
      const err = await res.json();
      if (err?.erro) msg = err.erro;
    } catch {
      // ignore
    }
    throw new ApiError(msg, res.status);
  }
  return res.status === 204 ? undefined as T : (await res.json()) as T;
}

export const api = {
  login: (login: string, senha: string) =>
    request<{ usuario: Usuario }>(
      "/api/v1/auth/login",
      {
        method: "POST",
        body: JSON.stringify({ login, senha }),
      },
      false,
    ),

  me: () => request<Usuario>("/api/v1/auth/me"),

  logout: async () => {
    const sair = () => request<void>("/api/v1/auth/logout", { method: "POST" }, false);
    await (navigator.locks ? navigator.locks.request("movseg-sessao", sair) : sair());
    usuarioAtual = null;
  },

  indicadores: () =>
    request<IndicadoresDashboard>("/api/v1/dashboard/indicadores"),

  listarUnidades: (busca?: string, pagina = 0, tamanho = 50) =>
    request<UnidadeResumo[]>(
      `/api/v1/unidades?pagina=${pagina}&tamanho=${tamanho}${busca ? `&busca=${encodeURIComponent(busca)}` : ""}`
    ),

  listarUsuarios: (pagina = 0, tamanho = 50) =>
    request<Usuario[]>(`/api/v1/auth/usuarios?pagina=${pagina}&tamanho=${tamanho}`),

  alterarAcesso: (unidadeId: string, usuarioId: string, conceder: boolean) =>
    request<void>(`/api/v1/unidades/${unidadeId}/acessos/${usuarioId}`, {
      method: conceder ? "PUT" : "DELETE",
    }),

  buscarTimelinePorCodigo: (codigo: string) =>
    request<TimelineUnidade>(
      `/api/v1/unidades/codigo/${encodeURIComponent(codigo)}`
    ),

  buscarTimeline: (id: string) =>
    request<TimelineUnidade>(`/api/v1/unidades/${id}/timeline`),

  criarUnidade: (payload: {
    produtoId: string;
    numeroSerie: string;
    loteFabricacao: string;
    ordemProducao: string;
    codigoQr?: string;
    transportadora?: string;
    destinoCidade?: string;
    clienteDestinatario?: string;
  }) =>
    request<UnidadeResumo>("/api/v1/unidades", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  revalidarLedger: (unidadeId: string) =>
    request<AuditoriaLedger>(`/api/v1/unidades/${unidadeId}/revalidar-ledger`, {
      method: "POST",
    }),

  verificarEvidencias: (unidadeId: string) =>
    request<{ total: number; integras: number; indisponiveis: string[]; divergentes: string[] }>(
      `/api/v1/unidades/${unidadeId}/verificar-evidencias`, { method: "POST" },
    ),

  registrarMarcoFabril: (
    unidadeId: string,
    payload: {
      etapa: EtapaRastreabilidade;
      resultado: ResultadoMarco;
      localDescricao: string;
      observacoes: string;
      checklistMetadados: Record<string, unknown>;
      houveAvaria: boolean;
      tipoAvaria?: string;
      descricaoAvaria?: string;
    },
    arquivo: File,
    operacao = crypto.randomUUID(),
  ) => {
    const form = new FormData();
    form.append("dados", JSON.stringify(payload));
    form.append("arquivos", arquivo);
    return request(`/api/v1/unidades/${unidadeId}/marcos-com-evidencias`, {
      method: "POST",
      headers: { "Idempotency-Key": operacao },
      body: form,
    });
  },

  listarProdutos: (pagina = 0, tamanho = 50) =>
    request<Produto[]>(`/api/v1/produtos?pagina=${pagina}&tamanho=${tamanho}`),

  criarProduto: (payload: {
    sku: string;
    nome: string;
    linhaProducao: string;
    especificacoesTecnicas: Record<string, unknown>;
    checklistPadrao: ChecklistItem[];
  }) =>
    request<Produto>("/api/v1/produtos", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  atualizarChecklistProduto: (
    produtoId: string,
    checklistPadrao: ChecklistItem[]
  ) =>
    request<Produto>(`/api/v1/produtos/${produtoId}/checklist`, {
      method: "PUT",
      body: JSON.stringify({ checklistPadrao }),
    }),

  listarOcorrencias: (pagina: number, tamanho: number, busca: string, unidade: string | null) => {
    const params = new URLSearchParams({ pagina: String(pagina), tamanho: String(tamanho), busca });
    if (unidade) params.set("unidade", unidade);
    return request<OcorrenciaAvaria[]>(`/api/v1/ocorrencias?${params}`);
  },

  analisarOcorrencia: (
    id: string,
    payload: {
      statusChamado: StatusOcorrencia;
      etapaResponsavelApurada: OrigemAvaria;
      parecerTecnico: string;
    }
  ) =>
    request<OcorrenciaAvaria>(`/api/v1/ocorrencias/${id}/analise`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  rastreioPublico: (codigoQr: string) =>
    request<PublicoRastreio>(
      `/api/v1/publico/rastreio/${encodeURIComponent(codigoQr)}`,
      undefined,
      false,
    ),
};
