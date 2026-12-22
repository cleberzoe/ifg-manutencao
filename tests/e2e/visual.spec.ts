import { expect, test } from "@playwright/test";
import { entrar, semViolacoes } from "./apoio";

const visual = (page: import("@playwright/test").Page) => page.evaluate(() => document.documentElement.dataset.visual);

test("escolhe o Liquid Glass em Aparência e a escolha fica guardada", async ({ page }) => {
  await page.goto("/");
  expect(await visual(page)).toBe("ifg");
  await page.getByRole("button", { name: "Aparência" }).click();
  await semViolacoes(page);
  await page.getByText("Liquid Glass", { exact: true }).click();
  await expect.poll(() => visual(page)).toBe("liquid");
  await expect(page.getByRole("radio", { name: "Liquid Glass" })).toBeChecked();
  await page.getByText("Escuro", { exact: true }).click();
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.modo)).toBe("escuro");
  await page.reload();
  expect(await visual(page)).toBe("liquid");
  expect(await page.evaluate(() => document.documentElement.dataset.modo)).toBe("escuro");
});

for (const tema of ["claro", "escuro"]) {
  test(`Liquid Glass no tema ${tema} sem violações de acessibilidade`, async ({ page }) => {
    await page.addInitScript((t) => {
      localStorage.setItem("visual", "liquid");
      localStorage.setItem("tema", t);
    }, tema);
    for (const url of ["/", "/avisar?l=B-T-LAB1"]) {
      await page.goto(url);
      await semViolacoes(page);
    }
    await entrar(page, "gestora@ifg.edu.br");
    for (const url of ["/painel", "/painel/manutencao", "/painel/manutencao/chamados", "/painel/manutencao/quadro", "/painel/contratos"]) {
      await page.goto(url);
      await semViolacoes(page);
    }
  });
}

test("alto contraste vale nos dois visuais e desliga os efeitos", async ({ page }) => {
  for (const v of ["ifg", "liquid"]) {
    await page.goto("/");
    await page.evaluate((x) => {
      localStorage.setItem("visual", x);
      localStorage.setItem("contraste", "alto");
    }, v);
    await page.reload();
    await expect(page.locator(".fundo")).toBeHidden();
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe("rgb(0, 0, 0)");
    await semViolacoes(page);
  }
});

test.describe("celular", () => {
  test.use({ viewport: { width: 390, height: 800 } });
  for (const v of ["ifg", "liquid"]) {
    test(`o menu ocupa a tela no visual ${v}`, async ({ page }) => {
      await page.addInitScript((x) => localStorage.setItem("visual", x), v);
      await entrar(page, "gestora@ifg.edu.br");
      await page.locator("header summary").click();
      const menu = page.locator(".menu-celular");
      await expect(menu).toBeVisible();
      expect((await menu.boundingBox())!.height).toBeGreaterThan(600);
      await menu.getByRole("link", { name: "Chamados" }).click();
      await page.waitForURL(/chamados/);
      await expect(menu).toBeHidden();
    });
  }
});
