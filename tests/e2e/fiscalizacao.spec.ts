import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { entrar, semViolacoes } from "./apoio";

const PDF =
  "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n";

const xmlBase = readFileSync(fileURLToPath(new URL("../unit/fixtures/nfse-nacional.xml", import.meta.url)), "utf8");

test("fiscalização manual: XML, nota digitada, glosa de 3,5% e conferência", async ({ page }) => {
  test.setTimeout(120_000);
  await entrar(page, "gestora@ifg.edu.br");

  // Contrato novo com a empresa que emite a nota do XML de exemplo
  await page.goto("/painel/contratos/novo");
  const numero = `${Date.now().toString().slice(-5)}/2026`;
  await page.getByLabel("Número do contrato").fill(numero);
  await page.getByLabel("Tipo do contrato").selectOption("SERVICO_DEDICACAO_EXCLUSIVA");
  await page.getByLabel("Objeto").fill("Serviços de limpeza e conservação (teste da fiscalização).");
  const fornecedor = await page.locator("select[name=fornecedorId] option", { hasText: "Limp" }).first().getAttribute("value");
  await page.getByLabel("Empresa contratada").selectOption(fornecedor!);
  await page.getByLabel("Início da vigência", { exact: true }).fill("2026-01-01");
  await page.getByLabel("Fim da vigência", { exact: true }).fill("2027-12-31");
  await page.getByLabel("Valor global").fill("296.296,08");
  await page.getByLabel("Tipo de lista no Contratos.gov.br").selectOption("PRESTACAO_SERVICOS");
  await page.getByRole("button", { name: "Salvar contrato" }).click();
  await expect(page.getByRole("heading", { name: `Contrato ${numero}` })).toBeVisible();

  // Item do contrato
  await page.locator("summary", { hasText: "Incluir item" }).click();
  const formItem = page.locator("form", { has: page.getByRole("button", { name: "Incluir item" }) });
  await formItem.getByLabel("Descrição").fill("Postos de limpeza, 44 horas semanais");
  await formItem.getByLabel("Quantidade").fill("24");
  await formItem.getByLabel("Valor unitário").fill("12.345,67");
  await formItem.getByRole("button", { name: "Incluir item" }).click();
  await expect(page.getByText("Item incluído.")).toBeVisible();
  await semViolacoes(page);

  // Abre a fiscalização de novembro
  await page.getByText("Abrir fiscalização de um mês").click();
  await page.getByLabel("Mês de referência").fill("2026-11");
  await page.getByRole("button", { name: "Abrir fiscalização" }).click();
  await expect(page.getByRole("heading", { name: "Fiscalização de novembro de 2026" })).toBeVisible();
  await semViolacoes(page);

  // Nota pelo XML (número novo a cada execução, para não cair na conferência de duplicidade)
  const nXml = String(Math.floor(Math.random() * 900_000) + 100_000);
  const xml = xmlBase.replaceAll("<nNFSe>452</nNFSe>", `<nNFSe>${nXml}</nNFSe>`).replaceAll("<nDPS>452</nDPS>", `<nDPS>${nXml}</nDPS>`);
  await page.getByLabel("Arquivos das notas").setInputFiles({ name: "nota.xml", mimeType: "application/xml", buffer: Buffer.from(xml) });
  await page.getByRole("button", { name: "Enviar notas" }).click();
  await expect(page.getByRole("heading", { name: new RegExp(`Nota nº ${nXml}`) })).toBeVisible();
  await expect(page.getByText("Lido do XML", { exact: false })).toBeVisible();
  await semViolacoes(page);

  // Glosa de 3,5% sobre R$ 12.345,67
  await page.locator("summary", { hasText: "Registrar glosa" }).click();
  await page.getByLabel("Percentual").fill("3,5");
  await page.getByLabel("Motivo").fill("Posto descoberto em parte do mês, conforme o IMR.");
  await page.getByRole("button", { name: "Registrar glosa" }).click();
  await expect(page.getByText("Glosa registrada. Confira a nota de novo.")).toBeVisible();
  const calculo = page.getByRole("region", { name: "Memória de cálculo" });
  await expect(calculo.getByText("R$ 432,10")).toBeVisible();
  await expect(calculo.getByText("R$ 11.913,57")).toBeVisible();
  await page.getByRole("button", { name: "Confirmar conferência" }).click();
  await expect(page.getByText(/^Nota conferida em/)).toBeVisible();
  await semViolacoes(page);

  // Nota em PDF, sem IA configurada: abre ao lado do formulário para digitar
  await page.getByRole("link", { name: "novembro de 2026" }).click();
  await page.locator("summary", { hasText: "Enviar notas" }).click();
  await page.getByLabel("Arquivos das notas").setInputFiles({ name: "fatura.pdf", mimeType: "application/pdf", buffer: Buffer.from(PDF) });
  await page.getByRole("button", { name: "Enviar notas" }).click();
  await expect(page.getByRole("heading", { name: "Digitar nota fiscal" })).toBeVisible();
  await expect(page.locator('iframe[title="Documento da nota: fatura.pdf"]')).toBeVisible();
  const nManual = String(Math.floor(Math.random() * 900_000) + 100_000);
  await page.getByLabel("Número", { exact: true }).fill(nManual);
  await page.getByLabel("Data de emissão").fill("2026-12-01");
  await page.getByLabel("Descrição").fill("Materiais de limpeza de novembro");
  await page.getByLabel("Valor unitário").fill("1000,00");
  await page.getByLabel("Valor total").fill("1.000,00");
  await page.getByLabel("Valor bruto (faturado)").fill("1.000,00");
  await page.getByLabel("Recebida em").fill("2026-12-18");
  await semViolacoes(page);
  await page.getByRole("button", { name: "Salvar nota" }).click();
  await expect(page.getByText("Nota salva.", { exact: false })).toBeVisible();
  await expect(page.locator('iframe[title="Documento da nota: fatura.pdf"]')).toBeVisible();
  // Recebida em 18/12/2026: 10 dias úteis (valor acima do limite), sem 25/12 e fins de semana
  await expect(page.getByRole("region", { name: "Prazos de pagamento" }).getByText("05/01/2027")).toBeVisible();
  await page.getByRole("button", { name: "Confirmar conferência" }).click();
  await expect(page.getByText(/^Nota conferida em/)).toBeVisible();

  // Avança a etapa
  await page.getByRole("link", { name: "novembro de 2026" }).click();
  await expect(page.getByRole("row", { name: new RegExp(nXml) }).getByText("R$ 11.913,57")).toBeVisible();
  await page.getByRole("button", { name: "Avançar para “Notas conferidas”" }).click();
  await expect(page.getByText("Fiscais: gerar e revisar a Lista de Verificação")).toBeVisible();
  await expect(page.getByRole("link", { name: "Digitar nota" })).toHaveCount(0);
  await expect(page.getByLabel("Arquivos das notas")).toHaveCount(0);
  await semViolacoes(page);

  // Guia do Contratos.gov.br: os mesmos valores da tela, no formato do site do governo
  await page.getByRole("link", { name: new RegExp(`Nº ${nXml}`) }).click();
  await page.getByRole("link", { name: "Guia para lançar no Contratos.gov.br" }).click();
  await expect(page.getByRole("heading", { name: `Lançar a nota nº ${nXml} no Contratos.gov.br` })).toBeVisible();
  const aba2 = page.getByRole("region", { name: "Aba 2: Itens" });
  await expect(aba2.getByText("432,10", { exact: true })).toBeVisible();
  await expect(aba2.getByText("11.913,57", { exact: true })).toBeVisible();
  await expect(aba2.getByText("12.345,67", { exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: /Aba 1/ }).getByText("01/12/2026", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Copiar tudo" })).toBeVisible();
  await semViolacoes(page);
});

test("a gestão de contratos muda o texto do guia sem programador", async ({ page }) => {
  await entrar(page, "gestora@ifg.edu.br");
  await page.goto("/painel/contratos/guia");
  await expect(page.getByRole("heading", { name: "Guia do Contratos.gov.br" })).toBeVisible();
  await semViolacoes(page);
  const texto = `Confira o SICAF no dia do lançamento (${Date.now()}).`;
  await page.getByRole("textbox", { name: "Ajuda" }).first().fill(texto);
  await page.getByRole("button", { name: "Gravar nova versão do guia" }).click();
  await expect(page.getByText(/Versão \d+ do guia gravada/)).toBeVisible();
  // Aparece no guia de qualquer nota conferida
  await page.goto("/painel/contratos");
  await page.getByRole("link", { name: /08\/2024/ }).first().click();
  // Fiscalização do seed (mês anterior), com a nota 1201 conferida
  const mes = new Date();
  mes.setMonth(mes.getMonth() - 1);
  await page.getByRole("link", { name: new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric" }).format(mes) }).first().click();
  await page.getByRole("link", { name: /^Nº 1201/ }).click();
  await page.getByRole("link", { name: "Guia para lançar no Contratos.gov.br" }).click();
  await expect(page.getByText(texto)).toBeVisible();
});

test("fiscal só vê a fiscalização dos contratos em que foi designado", async ({ page }) => {
  await entrar(page, "tecnico@ifg.edu.br");
  await page.goto("/painel/contratos");
  await page.getByRole("link", { name: /08\/2024/ }).first().click();
  await expect(page.getByRole("heading", { name: "Fiscalização mensal" })).toBeVisible();
  await page.goto("/painel/contratos");
  await page.getByRole("link", { name: /03\/2025/ }).first().click();
  await expect(page.getByRole("heading", { name: /Contrato 03\/2025/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Fiscalização mensal" })).toHaveCount(0);
});
