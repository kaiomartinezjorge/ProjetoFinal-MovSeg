import { expect, test } from "@playwright/test";
import { configuracaoWeb, pendenciasPublicacao } from "../src/lib/publicacao";

test("diagnóstico de publicação informa os campos inválidos sem divulgar valores", () => {
  const env: NodeJS.ProcessEnv = {
    NODE_ENV: "production",
    MOVSEG_WEB_ORIGIN: "https://projetofinal-movseg.onrender.com/",
    MOVSEG_API_URL: "https://api.example.test",
    MOVSEG_PRIVACIDADE_EMAIL: "valor-invalido",
    MOVSEG_CONTROLADOR: "   ",
  };
  const pendencias = pendenciasPublicacao(env);
  expect(pendencias.map(p => p.split(" ")[0])).toEqual([
    "MOVSEG_WEB_ORIGIN", "MOVSEG_CONTROLADOR", "MOVSEG_RETENCAO_TEXTO", "MOVSEG_PRIVACIDADE_EMAIL",
  ]);
  expect(pendencias.join()).not.toContain("valor-invalido");
  expect(pendencias.join()).not.toContain("onrender.com");
  expect(configuracaoWeb(env).valida).toBe(false);
});

test("produção sem flag explícita ainda exige HTTPS e canal de privacidade", () => {
  const env: NodeJS.ProcessEnv = {
    NODE_ENV: "production",
    MOVSEG_API_URL: "https://api.example.test",
    MOVSEG_WEB_ORIGIN: "https://web.example.test",
    MOVSEG_CONTROLADOR: "Empresa",
    MOVSEG_RETENCAO_TEXTO: "Política interna de teste",
    MOVSEG_PRIVACIDADE_EMAIL: "teste@example.test",
  };
  expect(configuracaoWeb(env)).toEqual({ segura: true, valida: true });
  for (const valor of ["http://api.example.test", "https://a@api.example.test", "https://api.example.test/path"]) {
    expect(configuracaoWeb({ ...env, MOVSEG_API_URL: valor }).valida).toBe(false);
  }
  expect(configuracaoWeb({ ...env, MOVSEG_PRIVACIDADE_EMAIL: "" }).valida).toBe(false);
  expect(configuracaoWeb({ ...env, MOVSEG_LOCAL_HTTP: "true" }).segura).toBe(true);
});

test("recusa alteração de outra origem antes de chamar a API", async ({ request }) => {
  const resposta = await request.post("/api/v1/auth/logout", {
    headers: { Origin: "https://externo.example.test" },
  });
  expect(resposta.status()).toBe(403);
  expect(resposta.headers()["cache-control"]).toContain("no-store");
});
