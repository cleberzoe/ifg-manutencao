import { expect, test } from "@playwright/test";
import { ipAleatorio, semViolacoes } from "./apoio";

test.use({ extraHTTPHeaders: { "x-forwarded-for": ipAleatorio() } });

test("aviso pelo QR code, sem login, e acompanhamento pelo protocolo", async ({ page }) => {
  const inicio = Date.now();
  await page.goto("/r/B-T-LAB1");
  await expect(page).toHaveURL(/\/avisar\?l=B-T-LAB1/);
  await expect(page.getByText("Laboratório de Informática 1").first()).toBeVisible();

  await page.getByRole("radio").nth(Math.floor(Math.random() * 4)).click();
  const outro = page.getByRole("button", { name: "Não, é outro problema" });
  const descricao = page.getByLabel(/Descrição/);
  await page.waitForTimeout(800); // a busca de avisos parecidos roda logo após escolher o tipo
  await expect(descricao.or(outro).first()).toBeVisible();
  if (await outro.isVisible()) await outro.click();
  await descricao.fill(`Teste automático ${Date.now()}: tomada solta na bancada.`);
  await page.getByRole("button", { name: "Enviar aviso" }).click();

  await expect(page.getByRole("heading", { name: "Aviso enviado. Obrigado!" })).toBeVisible();
  const protocolo = (await page.getByText(/^MAN-\d{4}-\d{6}$/).textContent())!.trim();
  expect(Date.now() - inicio).toBeLessThan(60_000);

  await page.getByRole("link", { name: /Acompanhar/ }).first().click();
  await expect(page.getByText(`Aviso ${protocolo}`)).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Recebido" })).toBeVisible();
});

test("páginas públicas sem violações de acessibilidade", async ({ page }) => {
  for (const url of ["/", "/avisar", "/avisar?l=B-T-LAB1", "/acompanhar", "/entrar", "/privacidade"]) {
    await page.goto(url);
    await semViolacoes(page);
  }
});
