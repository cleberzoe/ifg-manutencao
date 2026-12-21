/**
 * Gera os modelos .docx padrão da fiscalização (com marcadores {{campo}}), usados no seed.
 * Rodar: npx tsx scripts/gerar-modelos-padrao.ts
 * Os arquivos ficam em src/modules/contratos/fiscalizacao/documentos/padrao/ e vão para o Git.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  Packer,
  PageNumber,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";

const PASTA = join(process.cwd(), "src/modules/contratos/fiscalizacao/documentos/padrao");
const FONTE = "Arial";

const p = (texto: string, o: { negrito?: boolean; centro?: boolean; tamanho?: number; antes?: number; depois?: number; justificado?: boolean } = {}) =>
  new Paragraph({
    alignment: o.centro ? AlignmentType.CENTER : o.justificado ? AlignmentType.JUSTIFIED : AlignmentType.LEFT,
    spacing: { before: o.antes ?? 0, after: o.depois ?? 120, line: 300 },
    children: [new TextRun({ text: texto, bold: o.negrito, size: o.tamanho ?? 22, font: FONTE })],
  });

const borda = { style: BorderStyle.SINGLE, size: 4, color: "808080" };
const bordas = { top: borda, bottom: borda, left: borda, right: borda };

const celula = (texto: string, o: { negrito?: boolean; largura?: number } = {}) =>
  new TableCell({
    borders: bordas,
    width: o.largura ? { size: o.largura, type: WidthType.PERCENTAGE } : undefined,
    margins: { top: 60, bottom: 60, left: 100, right: 100 },
    children: [p(texto, { negrito: o.negrito, tamanho: 20, depois: 0 })],
  });

const tabela = (cabecalho: string[], linha: string[], larguras: number[]) =>
  new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({ tableHeader: true, children: cabecalho.map((t, i) => celula(t, { negrito: true, largura: larguras[i] })) }),
      new TableRow({ children: linha.map((t, i) => celula(t, { largura: larguras[i] })) }),
    ],
  });

const cabecalho = new Header({
  children: [
    p("{{orgao}}", { centro: true, negrito: true, tamanho: 20, depois: 0 }),
    p("{{campus}} – {{unidade}}", { centro: true, tamanho: 18, depois: 200 }),
  ],
});

const rodape = new Footer({
  children: [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({ text: "Contrato nº {{contrato_numero}} – {{mes_referencia_curto}} – página ", size: 16, font: FONTE }),
        new TextRun({ children: [PageNumber.CURRENT], size: 16, font: FONTE }),
      ],
    }),
  ],
});

const tabelaNotas = tabela(
  ["Documento", "Emissão", "Valor faturado (R$)", "Glosa (R$)", "Valor líquido (R$)"],
  ["{{#notas}}{{tipo}} nº {{numero}}", "{{emissao}}", "{{valor_bruto}}", "{{valor_glosa}}", "{{valor_liquido}}{{/notas}}"],
  [34, 14, 18, 16, 18],
);

const identificacao = [
  p("Contrato nº {{contrato_numero}} – Processo {{contrato_processo}}", { negrito: true }),
  p("Contratada: {{empresa_razao_social}}, CNPJ {{empresa_cnpj}}"),
  p("Objeto: {{contrato_objeto}}", { justificado: true }),
  p("Mês de referência: {{mes_referencia}} ({{periodo_inicio}} a {{periodo_fim}})"),
];

const assinatura = (nome: string, linha2: string) => [
  p("{{local_data}}.", { antes: 240, depois: 600 }),
  p("Documento assinado eletronicamente no SUAP", { centro: true, tamanho: 18, depois: 0 }),
  p(nome, { centro: true, negrito: true, depois: 0 }),
  p(linha2, { centro: true }),
];

function documento(titulo: string, corpo: (Paragraph | Table)[]) {
  return new Document({
    creator: "Portal GEAD – IFG Câmpus Senador Canedo",
    title: titulo,
    styles: { default: { document: { run: { font: FONTE, size: 22 } } } },
    sections: [
      {
        properties: { page: { margin: { top: 1418, bottom: 1134, left: 1701, right: 1134 } } },
        headers: { default: cabecalho },
        footers: { default: rodape },
        children: [p(titulo.toUpperCase(), { centro: true, negrito: true, tamanho: 24, depois: 240 }), ...corpo],
      },
    ],
  });
}

const modelos: Record<string, Document> = {
  "termo-recebimento-provisorio": documento("Termo de Recebimento Provisório", [
    ...identificacao,
    p(
      "Por este termo, eu, {{responsavel_nome}}, SIAPE {{responsavel_siape}}, {{responsavel_funcao}} do contrato, designado pela {{responsavel_portaria}}, recebo PROVISORIAMENTE os serviços prestados no mês de {{mes_referencia}}, conforme os documentos de cobrança abaixo, para efeito de posterior verificação da conformidade com as exigências do contrato, nos termos do art. 140, I, a, da Lei nº 14.133/2021.",
      { justificado: true, antes: 200 },
    ),
    tabelaNotas,
    p("Valor faturado: {{valor_bruto}}. Glosas: {{valor_glosa}}. Valor líquido: {{valor_liquido}} ({{valor_liquido_extenso}}).", { antes: 200, justificado: true }),
    p("Glosas: {{glosas_texto}}", { justificado: true }),
    p("Execução no mês: {{resumo_execucao}}", { justificado: true }),
    p("Ocorrências: {{ocorrencias}}", { justificado: true }),
    p("{{conclusao}}", { justificado: true }),
    ...assinatura("{{responsavel_nome}}", "{{responsavel_funcao}} – SIAPE {{responsavel_siape}}"),
  ]),
  "termo-recebimento-definitivo": documento("Termo de Recebimento Definitivo", [
    ...identificacao,
    p(
      "Por este termo, eu, {{gestor_nome}}, SIAPE {{gestor_siape}}, gestor do contrato, designado pela {{gestor_portaria}}, depois de analisados os Termos de Recebimento Provisório emitidos pela fiscalização e verificada a conformidade com as exigências do contrato, recebo DEFINITIVAMENTE os serviços prestados no mês de {{mes_referencia}}, nos termos do art. 140, I, b, da Lei nº 14.133/2021.",
      { justificado: true, antes: 200 },
    ),
    tabelaNotas,
    p("Valor faturado: {{valor_bruto}}. Glosas: {{valor_glosa}}. Valor líquido autorizado para pagamento: {{valor_liquido}} ({{valor_liquido_extenso}}).", { antes: 200, justificado: true }),
    p("Glosas: {{glosas_texto}}", { justificado: true }),
    p("Notas de empenho: {{empenhos_lista}}.", { justificado: true }),
    p("{{conclusao}}", { justificado: true }),
    ...assinatura("{{gestor_nome}}", "Gestor do contrato – SIAPE {{gestor_siape}}"),
  ]),
  "lista-verificacao": documento("Lista de Verificação", [
    ...identificacao,
    p("Documentos de cobrança: {{notas_lista}}. Valor líquido: {{valor_liquido}}.", { antes: 200 }),
    tabela(
      ["Item a verificar", "Documento", "Resultado", "Observação"],
      ["{{#itens_verificacao}}{{pergunta}}", "{{documento}}", "{{resultado}}", "{{observacao}}{{/itens_verificacao}}"],
      [40, 22, 14, 24],
    ),
    p("Observações gerais: {{ocorrencias}}", { antes: 200, justificado: true }),
    ...assinatura("{{responsavel_nome}}", "{{responsavel_funcao}} – SIAPE {{responsavel_siape}}"),
  ]),
  "relatorio-fiscalizacao": documento("Relatório de Fiscalização", [
    ...identificacao,
    p("1. Execução do contrato no mês", { negrito: true, antes: 200 }),
    p("{{resumo_execucao}}", { justificado: true }),
    p("2. Documentos de cobrança", { negrito: true, antes: 200 }),
    tabelaNotas,
    p("3. Glosas", { negrito: true, antes: 200 }),
    p("{{glosas_texto}}", { justificado: true }),
    p("4. Ocorrências", { negrito: true, antes: 200 }),
    p("{{ocorrencias}}", { justificado: true }),
    p("5. Conclusão", { negrito: true, antes: 200 }),
    p("{{conclusao}}", { justificado: true }),
    ...assinatura("{{responsavel_nome}}", "{{responsavel_funcao}} – SIAPE {{responsavel_siape}}"),
  ]),
};

mkdirSync(PASTA, { recursive: true });
for (const [nome, doc] of Object.entries(modelos)) {
  writeFileSync(join(PASTA, `${nome}.docx`), await Packer.toBuffer(doc));
  console.log(`${nome}.docx`);
}
