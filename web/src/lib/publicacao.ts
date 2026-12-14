function origemHttps(valor?: string) {
  if (!valor) return false;
  try {
    const url = new URL(valor);
    return url.protocol === "https:" && url.origin === valor;
  } catch {
    return false;
  }
}

export function pendenciasPublicacao(env: NodeJS.ProcessEnv): string[] {
  const pendencias: string[] = [];
  for (const campo of ["MOVSEG_API_URL", "MOVSEG_WEB_ORIGIN"] as const) {
    if (!origemHttps(env[campo])) {
      pendencias.push(campo + " (use https://dominio sem barra final ou caminho)");
    }
  }
  for (const campo of ["MOVSEG_CONTROLADOR", "MOVSEG_RETENCAO_TEXTO"] as const) {
    if (!env[campo]?.trim()) pendencias.push(campo + " (texto obrigatório)");
  }
  if (!/^[^\s@?&#]+@[^\s@?&#]+\.[^\s@?&#]+$/.test(env.MOVSEG_PRIVACIDADE_EMAIL ?? "")) {
    pendencias.push("MOVSEG_PRIVACIDADE_EMAIL (informe um e-mail válido)");
  }
  return pendencias;
}

export function configuracaoWeb(env: NodeJS.ProcessEnv) {
  const local = env.MOVSEG_LOCAL_HTTP === "true"
    && env.MOVSEG_WEB_ORIGIN === "http://127.0.0.1:3000"
    && /^http:\/\/127\.0\.0\.1:\d{1,5}$/.test(env.MOVSEG_API_URL ?? "");
  const segura = env.MOVSEG_RELEASE === "true" || (env.NODE_ENV === "production" && !local);
  const valida = !segura || pendenciasPublicacao(env).length === 0;
  return { segura, valida };
}
