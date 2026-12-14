import { expect, test } from "@playwright/test";
import axe from "axe-core";

test("acessibilidade e largura das páginas públicas e internas", async ({ page }) => {
  test.setTimeout(150000);
  await page.addInitScript({ content: axe.source });
  for (const url of ["/", "/privacidade", "/rastreio/MOV-SEC-8893-XP", "/login",
    "/painel", "/operacoes", "/checklists", "/ocorrencias", "/auditoria"]) {
    await test.step(url, async () => {
      await page.setViewportSize({ width: 360, height: 800 });
      await page.goto(url, { waitUntil: "networkidle" });
      if (url === "/rastreio/MOV-SEC-8893-XP") await expect(page.getByText("Registros íntegros")).toBeVisible();
      if (["/painel", "/operacoes", "/checklists", "/ocorrencias", "/auditoria"].includes(url)) {
        await expect(page.getByRole("navigation", { name: "Portal operacional" })).toBeVisible();
      }
      const problemas = await page.evaluate(async () => {
        const ferramenta = (window as Window & { axe?: typeof axe }).axe!;
        const resultado = await ferramenta.run(document, {
          runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] },
        });
        return resultado.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]);
      });
      expect.soft(problemas, url).toEqual([]);
      for (const width of [360, 768, 1366]) {
        await page.setViewportSize({ width, height: 850 });
        await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
          .toBeLessThanOrEqual(0);
      }
      if (url === "/login") {
        await page.getByLabel("E-mail ou matrícula").fill(process.env.MOVSEG_E2E_EMAIL ?? "admin@movseg.com.br");
        await page.locator("#senha").fill(process.env.MOVSEG_E2E_SENHA ?? "MovSeg@2026");
        await page.getByRole("button", { name: "Entrar", exact: true }).click();
        await expect(page).toHaveURL(/\/painel$/);
      }
    });
  }
});
