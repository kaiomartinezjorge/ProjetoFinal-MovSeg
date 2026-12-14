import { expect, test } from "@playwright/test";

test("consulta pública e privacidade", async ({ page }) => {
  await page.goto("/rastreio/MOV-SEC-8893-XP");
  await expect(page.getByText("Registros íntegros")).toBeVisible();
  await page.goto("/privacidade");
  await expect(page.getByRole("heading", { name: "Privacidade no MovSeg" })).toBeVisible();
});

test("login, cookie HttpOnly e logout", async ({ page, context }) => {
  await page.goto("/painel");
  await expect(page).toHaveURL(/\/login$/);
  await page.getByLabel("E-mail ou matrícula").fill(process.env.MOVSEG_E2E_EMAIL ?? "admin@movseg.com.br");
  await page.locator("#senha").fill(process.env.MOVSEG_E2E_SENHA ?? "MovSeg@2026");
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page).toHaveURL(/\/painel$/);
  await expect(page.getByRole("navigation", { name: "Portal operacional" })).toBeVisible();
  const cookies = await context.cookies();
  expect(cookies.find((cookie) => cookie.name === "movseg-access")?.httpOnly).toBe(true);
  expect(await page.evaluate(() => localStorage.getItem("movseg_admin_token"))).toBeNull();
  const anterior = cookies.find((cookie) => cookie.name === "movseg-refresh");
  expect(anterior?.httpOnly).toBe(true);
  await context.clearCookies({ name: "movseg-access" });
  await page.reload();
  await expect(page.getByRole("navigation", { name: "Portal operacional" })).toBeVisible();
  const nova = (await context.cookies()).find((cookie) => cookie.name === "movseg-refresh");
  expect(nova?.value).toBeTruthy();
  expect(nova?.value).not.toEqual(anterior?.value);
  await page.getByRole("button", { name: /^Sair( da conta)?$/ }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto("/painel");
  await expect(page).toHaveURL(/\/login$/);
});

test("cadastro e reenvio após perda da confirmação do marco", async ({ page }, info) => {
  test.setTimeout(60000);
  const serie = `QA-${info.project.name}-${Date.now()}`;
  await page.goto("/login");
  await page.getByLabel("E-mail ou matrícula").fill(process.env.MOVSEG_E2E_EMAIL ?? "admin@movseg.com.br");
  await page.locator("#senha").fill(process.env.MOVSEG_E2E_SENHA ?? "MovSeg@2026");
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page).toHaveURL(/\/painel$/);
  await page.goto("/operacoes");
  await page.getByLabel("Nome do móvel").fill(serie);
  await page.locator('form:visible button[type="submit"]').click();
  await page.getByLabel("Ordem de produção").fill(serie);
  await page.getByLabel("Série", { exact: true }).fill(serie);
  await page.getByLabel("Lote", { exact: true }).fill(serie);
  await page.getByRole("button", { name: "Cadastrar e gerar QR" }).click();
  await expect(page.getByText("Etiqueta da unidade", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Registrar etapa", exact: true }).click();
  const opcao = page.locator("select[name=unidade] option").filter({ hasText: serie });
  await expect(opcao).toHaveCount(1);
  const id = await opcao.getAttribute("value");
  await page.locator("select[name=unidade]").selectOption(id!);
  await page.locator('input[type="file"]').setInputFiles("../backend/src/test/resources/evidencias/vistoria.mp4");
  const chaves: string[] = [];
  page.on("request", (req) => {
    if (req.url().endsWith("/marcos-com-evidencias")) chaves.push(req.headers()["idempotency-key"]);
  });
  // Enviar o multipart original pelo navegador e simular só a perda da resposta.
  await page.evaluate(() => {
    const enviar = window.fetch;
    window.fetch = async (...args) => {
      const resposta = await enviar(...args);
      if (resposta.url.endsWith("/marcos-com-evidencias") && resposta.ok) {
        window.fetch = enviar;
        throw new TypeError("Confirmação interrompida");
      }
      return resposta;
    };
  });
  const enviar = page.getByRole("button", { name: "Registrar etapa e evidência" });
  await enviar.click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Não foi possível conectar");
  await enviar.click();
  await expect(page.getByText(/Fabricação registrada/)).toBeVisible();
  expect(chaves[0]).toBeTruthy();
  expect(chaves).toEqual([chaves[0], chaves[0]]);
  const timeline = await page.request.get(`/api/v1/unidades/${id}/timeline`);
  expect((await timeline.json()).marcos).toHaveLength(1);
  await page.goto(`/painel?unidade=${id}`);
  await page.getByText("Gerenciar acesso a esta unidade").click();
  const contas = page.getByRole("combobox", { name: "Conta de trabalho" });
  const conta = contas.locator("option").filter({ hasText: "#MOT-0994" });
  await expect(conta).toHaveCount(1);
  await contas.selectOption((await conta.getAttribute("value"))!);
  await page.getByRole("button", { name: "Conceder acesso" }).click();
  await expect(page.getByText("Acesso concedido para esta unidade.")).toBeVisible();
  await page.getByRole("button", { name: "Revogar acesso" }).click();
  await expect(page.getByText("Acesso revogado para esta unidade.")).toBeVisible();
});

test("login por teclado e largura de celular", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/login");
  await page.getByLabel("E-mail ou matrícula").focus();
  await page.keyboard.press("Tab");
  await expect(page.locator("#senha")).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
