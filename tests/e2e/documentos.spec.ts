import { expect, test, type Page } from "@playwright/test";
import { Document, Packer, Paragraph, TextRun } from "docx";
import { entrar, semViolacoes } from "./apoio";

const PDF =
  "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n";

/** Abre a fiscalização de um mês ainda sem fiscalização no contrato 08/2024 (o teste pode rodar várias vezes). */
async function abrirMesLivre(page: Page) {
  await page.goto("/painel/contratos");
  await page.getByRole("link", { name: /08\/2024/ }).first().click();
  await page.waitForURL(/\/painel\/contratos\/c[a-z0-9]+$/);
  const contrato = page.url();
  const agora = new Date();
  for (let i = 2; i < 22; i++) {
    const d = new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth() - i, 1));
    const mes = d.toISOString().slice(0, 7);
    await page.goto(contrato);
    await page.getByText("Abrir fiscalização de um mês").click();
    await page.getByLabel("Mês de referência").fill(mes);
    await page.getByRole("button", { name: "Abrir fiscalização" }).click();
    const r = await Promise.race([
      page.getByRole("heading", { name: /^Fiscalização de / }).waitFor().then(() => "ok"),
      page.getByText(/Já existe a fiscalização|fora da vigência/).waitFor().then(() => "existe"),
    ]);
    if (r === "ok") return page.url();
  }
  throw new Error("Nenhum mês livre no contrato 08/2024");
}

test("termos: cada fiscal aprova o seu provisório e o gestor gera o definitivo", async ({ browser }) => {
  test.setTimeout(240_000);
  const fiscal = await (await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width: 1280, height: 900 } })).newPage();
  await entrar(fiscal, "tecnico@ifg.edu.br");
  const fiscalizacao = await abrirMesLivre(fiscal);

  // Documentos só depois das notas conferidas
  await expect(fiscal.getByText("Os documentos ficam disponíveis depois que as notas forem conferidas.")).toBeVisible();

  // Nota digitada (sem IA)
  await fiscal.getByRole("link", { name: "Digitar nota" }).click();
  const n = String(Math.floor(Math.random() * 900_000) + 100_000);
  await fiscal.getByLabel("Número", { exact: true }).fill(n);
  await fiscal.getByLabel("Data de emissão").fill("2026-12-01");
  await fiscal.getByLabel("Descrição").fill("Postos de limpeza do mês");
  await fiscal.getByLabel("Valor unitário").fill("12.345,67");
  await fiscal.getByLabel("Valor total").fill("12.345,67");
  await fiscal.getByLabel("Valor bruto (faturado)").fill("12.345,67");
  await fiscal.getByLabel("Recebida em").fill("2026-12-18");
  await fiscal.getByRole("button", { name: "Salvar nota" }).click();
  await expect(fiscal.getByText("Nota salva.", { exact: false })).toBeVisible();
  await fiscal.getByRole("button", { name: "Confirmar conferência" }).click();
  await expect(fiscal.getByText(/^Nota conferida em/)).toBeVisible();
  await fiscal.goto(fiscalizacao);
  await fiscal.getByRole("button", { name: "Avançar para “Notas conferidas”" }).click();
  await expect(fiscal.getByRole("button", { name: "Gerar documentos do mês" })).toBeVisible();
  // O fiscal não vê o botão do definitivo
  await expect(fiscal.getByRole("button", { name: "Gerar Termo de Recebimento Definitivo" })).toHaveCount(0);

  // Lista de Verificação em modo manual: documento enviado, respostas do fiscal
  await fiscal.getByRole("link", { name: "Responder a Lista de Verificação" }).click();
  await expect(fiscal.getByRole("heading", { name: "Lista de Verificação" })).toBeVisible();
  await fiscal.getByLabel("Documentos do mês").setInputFiles({ name: "cnd-federal.pdf", mimeType: "application/pdf", buffer: Buffer.from(PDF) });
  await fiscal.getByRole("button", { name: "Enviar documentos" }).click();
  await expect(fiscal.getByText("cnd-federal.pdf: enviado.")).toBeVisible();
  await expect(fiscal.getByRole("link", { name: /cnd-federal\.pdf/ })).toBeVisible();
  const itens = fiscal.locator("fieldset");
  const total = await itens.count();
  expect(total).toBeGreaterThan(5);
  for (let i = 0; i < total; i++) await itens.nth(i).getByLabel("Conforme", { exact: true }).check();
  await itens.nth(1).getByLabel("Não conforme").check();
  await fiscal.getByRole("button", { name: "Salvar respostas" }).click();
  await expect(fiscal.getByText("Explique o que não está conforme.")).toBeVisible();
  await itens.nth(1).getByLabel(/Observação/).fill("CND trabalhista vencida em 10/11/2026; empresa notificada.");
  await fiscal.getByRole("button", { name: "Salvar respostas" }).click();
  await expect(fiscal.getByText(/Respostas salvas\./)).toBeVisible();
  await expect(fiscal.getByText(`${total} de ${total} itens respondidos`, { exact: false })).toBeVisible();
  await semViolacoes(fiscal);
  await fiscal.goto(fiscalizacao);

  await fiscal.getByRole("button", { name: "Gerar documentos do mês" }).click();
  await expect(fiscal.getByText(/Gerados: Lista/)).toBeVisible({ timeout: 30_000 });
  await expect(fiscal.getByText(/Bruno Técnico \(fiscal técnico\): em revisão/)).toBeVisible();
  await semViolacoes(fiscal);

  // Revisão do termo provisório: valor da nota no documento, textos e aprovação
  await fiscal.getByRole("link", { name: "Termo de Recebimento Provisório" }).click();
  await expect(fiscal.getByRole("heading", { name: "Termo de Recebimento Provisório" })).toBeVisible();
  const doc = fiscal.locator(".documento");
  await expect(doc.getByText("R$ 12.345,67").first()).toBeVisible();
  await expect(doc.getByText("08/2024").first()).toBeVisible();
  await expect(fiscal.getByRole("button", { name: "Copiar para o SUAP" })).toBeVisible();
  await expect(fiscal.getByRole("link", { name: /Baixar em Word/ })).toBeVisible();
  await semViolacoes(fiscal);
  await fiscal.getByLabel("Resumo da execução do mês").fill("Os serviços de limpeza foram prestados conforme o contrato.");
  await fiscal.getByLabel("Ocorrências do mês").fill("Não houve ocorrências no período.");
  await fiscal.getByLabel("Conclusão").fill("Recebo provisoriamente os serviços do mês.");
  await fiscal.getByRole("button", { name: "Salvar textos" }).click();
  await expect(fiscal.getByText("Textos salvos e documento gerado de novo.")).toBeVisible();
  await expect(doc.getByText("Os serviços de limpeza foram prestados conforme o contrato.")).toBeVisible();
  await fiscal.getByRole("button", { name: "Aprovar documento" }).click();
  await expect(fiscal.getByRole("heading", { name: "Aprovado" })).toBeVisible();

  // A Lista gerada traz as respostas do fiscal e passa nas conferências
  const urlTrp = fiscal.url();
  await fiscal.goto(fiscalizacao);
  await fiscal.getByRole("link", { name: "Lista de Verificação", exact: true }).click();
  await expect(fiscal.locator(".documento").getByText("Não conforme")).toBeVisible();
  await expect(fiscal.locator(".documento").getByText("CND trabalhista vencida em 10/11/2026; empresa notificada.")).toBeVisible();
  await expect(fiscal.getByText("Conferências sem pendências", { exact: false })).toBeVisible();
  await fiscal.goto(urlTrp);

  // Impressão: página só com o documento
  const impressao = await fiscal.request.get(`/api/contratos/documentos/${fiscal.url().split("/").pop()}/imprimir`);
  expect(impressao.status()).toBe(200);
  expect(await impressao.text()).toContain("R$ 12.345,67");

  // Provisório assinado
  await fiscal.goto(fiscalizacao);
  await fiscal.getByRole("button", { name: "Avançar para “Documentos em revisão”" }).click();
  await fiscal.getByRole("button", { name: "Avançar para “Recebimento provisório assinado”" }).click();
  await expect(fiscal.getByText("Gestor: gerar e assinar o Termo de Recebimento Definitivo.")).toBeVisible();

  // Gestora: gera e aprova o definitivo
  const gestor = await (await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width: 1280, height: 900 } })).newPage();
  await entrar(gestor, "gestora@ifg.edu.br");
  await gestor.goto(fiscalizacao);
  await gestor.getByRole("button", { name: "Gerar Termo de Recebimento Definitivo" }).click();
  await expect(gestor.getByRole("heading", { name: "Termo de Recebimento Definitivo" })).toBeVisible();
  await expect(gestor.locator(".documento").getByText("R$ 12.345,67").first()).toBeVisible();
  await gestor.getByRole("button", { name: "Aprovar documento" }).click();
  await expect(gestor.getByRole("heading", { name: "Aprovado" })).toBeVisible();
  await gestor.goto(fiscalizacao);
  await gestor.getByRole("button", { name: "Avançar para “Recebimento definitivo assinado”" }).click();
  await expect(gestor.getByText("Fiscal técnico: lançar o Instrumento de Cobrança")).toBeVisible();

  // Fiscal técnico: guia do Contratos.gov.br e marcação do lançamento
  await fiscal.goto(fiscalizacao);
  await fiscal.getByRole("link", { name: `Nº ${n}` }).click();
  await fiscal.getByRole("link", { name: "Guia para lançar no Contratos.gov.br" }).click();
  await expect(fiscal.getByRole("region", { name: /Aba 6/ }).getByText("Ana Gestora", { exact: true })).toBeVisible();
  await semViolacoes(fiscal);
  await fiscal.getByRole("button", { name: "Marcar como lançada" }).click();
  await expect(fiscal.getByText("Lançamento registrado.")).toBeVisible();
});

test("modelo sem marcadores vira modelo com marcadores", async ({ page }) => {
  test.setTimeout(120_000);
  const numero = `${Date.now().toString().slice(-4)}/2099`;
  const docx = await Packer.toBuffer(
    new Document({
      sections: [
        {
          children: [
            new Paragraph({ children: [new TextRun({ text: "Notificação", bold: true })] }),
            new Paragraph({ children: [new TextRun("Referente ao contrato nº "), new TextRun({ text: numero, bold: true }), new TextRun(", mês de outubro de 2026.")] }),
          ],
        },
      ],
    }),
  );
  await entrar(page, "gestora@ifg.edu.br");
  await page.goto("/painel/contratos/modelos");
  await expect(page.getByRole("heading", { name: "Modelos de documentos" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Termo de Recebimento Provisório", exact: true })).toBeVisible();
  await semViolacoes(page);
  await page.getByLabel("Tipo de documento").selectOption({ label: "Relatório de Fiscalização" });
  await page.getByLabel("Nome do modelo").fill(`Relatório de teste ${numero}`);
  await page.getByLabel("Vale para").selectOption("CONTRATO");
  const contrato = await page.locator("select[name=contratoId] option", { hasText: /^03\/2025/ }).getAttribute("value");
  await page.getByLabel("Contrato", { exact: true }).selectOption(contrato!);
  await page.getByLabel("Arquivo .docx").setInputFiles({ name: "relatorio.docx", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", buffer: docx });
  await page.getByRole("button", { name: "Enviar modelo" }).click();
  await expect(page.getByText("O documento não tem marcadores", { exact: false })).toBeVisible();
  await semViolacoes(page);

  await page.getByRole("button", { name: "Indicar trecho à mão" }).click();
  await page.getByRole("textbox", { name: "Trecho 1" }).fill(numero);
  await page.getByLabel("Vira o campo").selectOption("contrato_numero");
  await page.getByRole("button", { name: "Indicar trecho à mão" }).click();
  await page.getByRole("textbox", { name: "Trecho 2" }).fill("outubro de 2026");
  await page.getByLabel("Vira o campo").nth(1).selectOption("mes_referencia");
  await page.getByRole("button", { name: "Gravar nova versão com os marcadores" }).click();
  await expect(page.getByText("Versão 2 gravada com os marcadores.")).toBeVisible();
  await expect(page.getByRole("heading", { name: /^Versão 2/ })).toBeVisible();
  await expect(page.getByText("{{contrato_numero}}").first()).toBeVisible();
  await expect(page.getByText("{{mes_referencia}}").first()).toBeVisible();
  // Desativa para não atrapalhar outros testes do contrato 03/2025
  await page.getByRole("button", { name: "Desativar modelo" }).click();
  await expect(page.getByRole("button", { name: "Voltar a usar este modelo" })).toBeVisible();
});

test("painel mostra as pendências do fiscal", async ({ page }) => {
  await entrar(page, "tecnico@ifg.edu.br");
  await page.goto("/painel");
  await page.getByRole("link", { name: /Suas pendências de fiscalização/ }).click();
  await expect(page.getByRole("heading", { name: "Minhas pendências de fiscalização" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Notas a conferir" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Nota nº 1202" })).toBeVisible();
  await semViolacoes(page);
});

test("configuração mostra o uso da IA", async ({ page }) => {
  await entrar(page, "gestora@ifg.edu.br");
  await page.goto("/painel/contratos/configuracao");
  await expect(page.getByRole("heading", { name: "Uso da IA" })).toBeVisible();
  await semViolacoes(page);
});
