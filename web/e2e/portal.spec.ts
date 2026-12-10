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
  await page.getByRole("button", { name: "Sair", exact: true }).filter({ visible: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto("/painel");
  await expect(page).toHaveURL(/\/login$/);
});
