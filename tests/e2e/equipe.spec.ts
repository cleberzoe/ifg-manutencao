import { expect, test } from "@playwright/test";
import { entrar, semViolacoes } from "./apoio";

test("senha errada mostra o erro e mantém o e-mail", async ({ page }) => {
  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill("gestora@ifg.edu.br");
  await page.getByLabel("Senha").fill("errada");
  await page.locator("main button[type=submit]").click();
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page.getByLabel("E-mail")).toHaveValue("gestora@ifg.edu.br");
});

test("gestora tria um chamado e o técnico vê a mudança em tempo real", async ({ browser }) => {
  const gestora = await (await browser.newContext()).newPage();
  const tecnico = await (await browser.newContext()).newPage();
  await entrar(gestora, "gestora@ifg.edu.br");
  await entrar(tecnico, "tecnico@ifg.edu.br");

  await gestora.goto("/painel/manutencao/chamados?status=RECEBIDO");
  const link = gestora.locator("main a[href^='/painel/manutencao/chamados/c']").first();
  const href = await link.getAttribute("href");
  test.skip(!href, "Sem chamados recebidos no seed");
  await tecnico.goto(href!);
  await gestora.goto(href!);
  await expect(tecnico.getByText("Ao vivo")).toBeVisible({ timeout: 15_000 });

  // Conta quantas vezes "Em triagem" aparece (selo e histórico): depois da mudança, aumenta
  const emTriagem = (p: typeof gestora) => p.locator("main").getByText("Em triagem", { exact: true }).filter({ visible: true });
  const antes = await emTriagem(tecnico).count();
  await gestora.getByLabel("Novo status").selectOption("EM_TRIAGEM");
  await gestora.getByRole("button", { name: "Salvar status" }).click();
  await expect(emTriagem(gestora)).not.toHaveCount(antes);
  // no modo "consulta" (Vercel) a atualização leva até 10 s
  await expect(emTriagem(tecnico)).not.toHaveCount(antes, { timeout: 20_000 });
});

test("telas da equipe sem violações de acessibilidade", async ({ page }) => {
  await entrar(page, "admin@ifg.edu.br");
  for (const url of [
    "/painel",
    "/painel/manutencao",
    "/painel/manutencao/chamados",
    "/painel/manutencao/quadro",
    "/painel/manutencao/mapa",
    "/painel/manutencao/agenda",
    "/painel/manutencao/servicos",
    "/painel/manutencao/materiais",
    "/painel/manutencao/materiais/nova",
    "/painel/manutencao/qrcodes",
    "/painel/manutencao/categorias",
    "/painel/admin/locais",
    "/painel/admin/pessoas",
    "/painel/admin/fornecedores",
    "/painel/admin/modulos",
    "/painel/atas",
  ]) {
    await page.goto(url);
    await semViolacoes(page);
  }
});

test.describe("tema escuro", () => {
  test.use({ colorScheme: "dark" });
  test("contraste no tema escuro", async ({ page }) => {
    for (const url of ["/", "/avisar?l=B-T-LAB1"]) {
      await page.goto(url);
      await semViolacoes(page);
    }
    await entrar(page, "gestora@ifg.edu.br");
    for (const url of ["/painel", "/painel/manutencao", "/painel/manutencao/chamados", "/painel/manutencao/quadro", "/painel/manutencao/agenda", "/painel/manutencao/materiais"]) {
      await page.goto(url);
      await semViolacoes(page);
    }
  });
});
