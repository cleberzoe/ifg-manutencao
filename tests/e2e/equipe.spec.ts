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
  // Dentro de main: enquanto a página chega aos poucos, uma cópia oculta pode ficar fora dele por instantes
  await gestora.locator("main").getByLabel("Novo status").selectOption("EM_TRIAGEM");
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
    for (const url of ["/painel", "/painel/manutencao", "/painel/manutencao/chamados", "/painel/manutencao/quadro", "/painel/manutencao/agenda", "/painel/manutencao/materiais", "/painel/contratos", "/painel/contratos/prazos", "/painel/contratos/novo", "/painel/contratos/modelos", "/painel/contratos/guia", "/painel/contratos/pendencias", "/painel/contratos/configuracao"]) {
      await page.goto(url);
      await semViolacoes(page);
    }
  });
});

test("duplica um pavimento com os ambientes de dentro", async ({ page }) => {
  await entrar(page, "admin@ifg.edu.br");
  const { id } = await (async () => {
    await page.goto("/painel/admin/locais");
    await page.getByRole("button", { name: "Expandir tudo" }).click();
    const href = await page.locator("tr", { has: page.getByText("B-T", { exact: true }) }).getByRole("link", { name: /^Duplicar/ }).getAttribute("href");
    return { id: href!.split("/")[4] };
  })();
  await page.goto(`/painel/admin/locais/${id}/duplicar`);
  await semViolacoes(page);
  const codigo = `T${Date.now().toString(36).toUpperCase()}`;
  await page.getByLabel("Nome da cópia").fill(`Pavimento teste ${codigo}`);
  await page.getByLabel("Código curto da cópia").fill(codigo);
  await expect(page.getByLabel(/Copiar também/)).toBeChecked();
  await page.getByRole("button", { name: "Duplicar local" }).click();
  await page.waitForURL(/duplicado=/);
  await expect(page.getByText(/Local duplicado com tudo que fica dentro/)).toBeVisible();
  await expect(page.getByText(`${codigo}-LAB1`, { exact: true })).toBeVisible();

  // Código repetido: mostra o erro e mantém o nome digitado
  await page.goto(`/painel/admin/locais/${id}/duplicar`);
  await page.getByLabel("Nome da cópia").fill("Outro nome");
  await page.getByLabel("Código curto da cópia").fill(codigo);
  await page.getByRole("button", { name: "Duplicar local" }).click();
  await expect(page.getByText(/já é usado/)).toBeVisible();
  await expect(page.getByLabel("Nome da cópia")).toHaveValue("Outro nome");
});

test("lista de locais expande e recolhe os sublocais", async ({ page }) => {
  await entrar(page, "admin@ifg.edu.br");
  await page.goto("/painel/admin/locais");
  const recolher = page.getByRole("button", { name: "Recolher tudo" });
  if (await recolher.isEnabled()) await recolher.click();
  const lab = page.getByRole("cell", { name: "B-T-LAB1", exact: true });
  await expect(lab).toBeHidden();
  const bloco = page.getByRole("button", { name: /^Bloco B/ });
  await expect(bloco).toHaveAttribute("aria-expanded", "false");
  await bloco.click();
  await expect(bloco).toHaveAttribute("aria-expanded", "true");
  await page.getByRole("button", { name: /^Térreo/ }).first().click();
  await expect(lab).toBeVisible();
  // O cabeçalho fixo cobre as linhas que rolaram para baixo dele; confere a página do topo.
  await page.evaluate(() => window.scrollTo(0, 0));
  await semViolacoes(page);
  // O navegador lembra o que ficou aberto
  await page.reload();
  await expect(lab).toBeVisible();
  await page.getByRole("button", { name: "Recolher tudo" }).click();
  await expect(lab).toBeHidden();
  await page.getByRole("button", { name: "Expandir tudo" }).click();
  await expect(lab).toBeVisible();
});

