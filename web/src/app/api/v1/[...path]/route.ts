import { NextRequest, NextResponse } from "next/server";
import { configuracaoWeb } from "@/lib/publicacao";

const resources = new Set(["auth", "dashboard", "unidades", "marcos", "evidencias", "produtos", "ocorrencias", "publico"]);
const { segura: isRelease, valida } = configuracaoWeb(process.env);
const apiBase = process.env.MOVSEG_API_URL ?? "http://localhost:8080";
const webOrigin = process.env.MOVSEG_WEB_ORIGIN;
const accessCookie = isRelease ? "__Secure-movseg-access" : "movseg-access";
const refreshCookie = isRelease ? "__Secure-movseg-refresh" : "movseg-refresh";
const forwardedHeaders = ["content-type", "content-disposition", "content-range", "accept-ranges", "retry-after", "x-request-id", "content-security-policy"];

function erro(message: string, status: number) {
  return NextResponse.json({ erro: message }, { status, headers: { "Cache-Control": "no-store" } });
}

function limparSessao(response: NextResponse) {
  definirCookie(response, accessCookie, "", "/api/v1", 0);
  definirCookie(response, refreshCookie, "", "/api/v1/auth", 0);
}

function definirCookie(response: NextResponse, name: string, value: string, path: string, maxAge: number) {
  response.cookies.set({ name, value, path, maxAge, httpOnly: true, secure: isRelease, sameSite: "lax" });
}

async function proxy(req: NextRequest, ctx: RouteContext<"/api/v1/[...path]">) {
  const response = await encaminhar(req, ctx);
  if (isRelease) response.headers.set("Strict-Transport-Security", "max-age=31536000");
  return response;
}

async function encaminhar(req: NextRequest, ctx: RouteContext<"/api/v1/[...path]">) {
  const { path } = await ctx.params;
  if (!resources.has(path[0]) || path.some((segment) => !/^[\p{L}\p{N}_. #+~-]{1,160}$/u.test(segment) || segment === "." || segment === "..")) {
    return erro("Recurso não encontrado.", 404);
  }
  const origem = webOrigin ?? req.nextUrl.origin;
  if (!valida) {
    return erro("Configuração de publicação incompleta.", 503);
  }
  if (req.method !== "GET" && req.method !== "HEAD" && req.headers.get("origin") !== origem) {
    return erro("Origem da operação inválida.", 403);
  }

  const acao = path.join("/");
  const sessao = req.method === "POST" && ["auth/login", "auth/refresh", "auth/logout"].includes(acao);
  const renovacao = acao === "auth/refresh";
  const logout = acao === "auth/logout";
  const token = req.cookies.get(accessCookie)?.value;
  const refresh = req.cookies.get(refreshCookie)?.value;
  const publica = path[0] === "publico";
  if (!sessao && !publica && !token) return erro("Sessão expirada.", 401);
  if ((renovacao || logout) && !refresh) {
    const response = logout ? new NextResponse(null, { status: 204 }) : erro("Sessão expirada.", 401);
    limparSessao(response);
    return response;
  }

  const headers = new Headers();
  const ip = req.headers.get("x-real-ip");
  if (process.env.MOVSEG_TRUST_EDGE_IP === "true" && ip) headers.set("X-Real-IP", ip);
  for (const name of ["content-type", "idempotency-key", "range"]) {
    const value = req.headers.get(name);
    if (value) headers.set(name, value);
  }
  if (token && !sessao && !publica) headers.set("Authorization", `Bearer ${token}`);
  let body: BodyInit | undefined = req.body ?? undefined;
  if (renovacao || logout) {
    body = JSON.stringify({ refreshToken: refresh });
    headers.set("Content-Type", "application/json");
  }
  const upstreamPath = path.map(encodeURIComponent).join("/");
  const endpoint = new URL(`/api/v1/${upstreamPath}`, apiBase);
  endpoint.search = req.nextUrl.search;
  const timeout = acao.endsWith("marcos-com-evidencias") || acao.endsWith("verificar-evidencias") ? 300_000 : 30_000;

  try {
    const init: RequestInit & { duplex: "half" } = {
      headers, body, method: req.method, cache: "no-store", redirect: "error",
      duplex: "half", signal: AbortSignal.any([req.signal, AbortSignal.timeout(timeout)]),
    };
    const upstream = await fetch(endpoint, init);
    if (logout && (upstream.ok || upstream.status === 401)) {
      const response = new NextResponse(null, { status: 204, headers: { "Cache-Control": "no-store" } });
      limparSessao(response);
      return response;
    }
    if (sessao && upstream.ok) {
      const data = await upstream.json();
      if (data.usuario.perfil === "ENTREGADOR") {
        await fetch(new URL("/api/v1/auth/logout", apiBase), {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refreshToken: data.refreshToken }), signal: init.signal,
        });
        return erro("Use o aplicativo móvel com seu perfil de entregador.", 403);
      }
      const response = NextResponse.json({ usuario: data.usuario }, { headers: { "Cache-Control": "no-store" } });
      definirCookie(response, accessCookie, data.token, "/api/v1", 900);
      definirCookie(response, refreshCookie, data.refreshToken, "/api/v1/auth", data.refreshExpiresIn);
      return response;
    }
    const response = new NextResponse(upstream.body, { status: upstream.status, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
    for (const name of forwardedHeaders) {
      const value = upstream.headers.get(name);
      if (value) response.headers.set(name, value);
    }
    if (renovacao && upstream.status === 401) limparSessao(response);
    return response;
  } catch (error) {
    return erro("Não foi possível conectar à API do MovSeg.", error instanceof DOMException && error.name === "TimeoutError" ? 504 : 502);
  }
}

export { proxy as GET, proxy as HEAD, proxy as POST, proxy as PUT, proxy as PATCH, proxy as DELETE };
