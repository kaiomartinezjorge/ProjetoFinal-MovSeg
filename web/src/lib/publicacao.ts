function origemHttps(valor?: string) {
  if (!valor) return false;
  try {
    const url = new URL(valor);
    return url.protocol === "https:" && url.origin === valor;
  } catch {
    return false;
  }
}

export function configuracaoWeb(env: NodeJS.ProcessEnv) {
  const local = env.MOVSEG_LOCAL_HTTP === "true"
    && env.MOVSEG_WEB_ORIGIN === "http://127.0.0.1:3000"
    && /^http:\/\/127\.0\.0\.1:\d{1,5}$/.test(env.MOVSEG_API_URL ?? "");
  const segura = env.MOVSEG_RELEASE === "true" || (env.NODE_ENV === "production" && !local);
  const valida = !segura || (origemHttps(env.MOVSEG_API_URL)
    && origemHttps(env.MOVSEG_WEB_ORIGIN)
    && Boolean(env.MOVSEG_CONTROLADOR?.trim())
    && Boolean(env.MOVSEG_RETENCAO_TEXTO?.trim())
    && /^[^\s@?&#]+@[^\s@?&#]+\.[^\s@?&#]+$/.test(env.MOVSEG_PRIVACIDADE_EMAIL ?? ""));
  return { segura, valida };
}
