import { expect, test } from "@playwright/test";
import { entrar, semViolacoes } from "./apoio";

test("cadastra contrato, designa fiscal e prorroga a vigência", async ({ page }) => {
  await entrar(page, "gestora@ifg.edu.br");
  await page.goto("/painel/contratos");
  await semViolacoes(page);
  await page.getByRole("link", { name: "Novo contrato" }).click();
  await semViolacoes(page);

  const numero = `${Date.now().toString().slice(-5)}/2026`;
  await page.getByLabel("Número do contrato").fill(numero);
  await page.getByLabel("Tipo do contrato").selectOption("SERVICO_CONTINUO");
  await page.getByLabel("Objeto").fill("Manutenção dos aparelhos de ar-condicionado do câmpus.");
  await page.getByLabel("Início da vigência", { exact: true }).fill("2026-03-01");
  await page.getByLabel("Fim da vigência", { exact: true }).fill("2027-03-01");
  await page.getByLabel("Valor mensal").fill("4.500,00");
  await page.getByRole("button", { name: "Salvar contrato" }).click();

  await expect(page.getByRole("heading", { name: `Contrato ${numero}` })).toBeVisible();
  await expect(page.getByText("Contrato salvo.")).toBeVisible();
  await expect(page.getByText("Prorrogação da vigência", { exact: true })).toBeVisible();
  await expect(page.getByText("R$ 4.500,00")).toBeVisible();
  await semViolacoes(page);

  // Designa o fiscal técnico
  await page.getByText("Designar gestor ou fiscal").click();
  await page.getByLabel("Servidor").selectOption({ label: "Bruno Técnico – Técnico em Eletrotécnica, CMAN" });
  await page.getByLabel("Função").selectOption("FISCAL_TECNICO");
  await page.getByLabel("Portaria de designação").fill("Portaria nº 77/2026");
  await page.getByRole("button", { name: "Designar" }).click();
  await expect(page.getByText("Designação registrada.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Fiscais técnicos" })).toBeVisible();

  // Conclui a prorrogação: o fim da vigência muda e a próxima prorrogação é criada
  const prorrogacao = page.locator("li", { hasText: "Prorrogação da vigência" }).first();
  await prorrogacao.getByText("Registrar andamento").click();
  await prorrogacao.getByLabel("Situação").selectOption("CONCLUIDO");
  await prorrogacao.getByRole("button", { name: "Salvar andamento" }).click();
  await expect(prorrogacao.getByText(/Informe até quando/)).toBeVisible();
  await prorrogacao.getByLabel("Nova data de fim da vigência").fill("2028-03-01");
  await prorrogacao.getByRole("button", { name: "Salvar andamento" }).click();
  await expect(page.getByText(/concluído, vigência até 01\/03\/2028/)).toBeVisible();
  await expect(page.getByRole("region", { name: "Prazos" }).locator("ol > li", { hasText: "Prorrogação da vigência" }).getByText("01/03/2028", { exact: true })).toBeVisible();

  await page.goto("/painel/contratos/prazos?dias=365");
  await semViolacoes(page);
});

test.describe("tema", () => {
  test.use({ colorScheme: "dark" });
  test("botão troca para o tema claro mesmo com o sistema no escuro", async ({ page }) => {
    await page.goto("/");
    const fundo = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    const escuro = await fundo();
    await page.getByRole("button", { name: "Tema escuro" }).click();
    await expect.poll(fundo).not.toBe(escuro);
    await expect.poll(fundo).toBe("rgb(255, 255, 255)");
    await page.reload();
    await expect.poll(fundo).toBe("rgb(255, 255, 255)");
  });
});
