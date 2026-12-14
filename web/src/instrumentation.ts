import { configuracaoWeb, pendenciasPublicacao } from "./lib/publicacao";

export function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && !configuracaoWeb(process.env).valida) {
    console.error("[MovSeg] Configuração de publicação incompleta. Confira no ambiente do portal:",
      pendenciasPublicacao(process.env).join(", "));
  }
}
