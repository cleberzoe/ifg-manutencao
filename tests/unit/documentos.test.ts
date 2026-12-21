import { describe, expect, it } from "vitest";
import { dataPorExtenso, inteiroPorExtenso, reaisPorExtenso } from "@/modules/contratos/fiscalizacao/documentos/extenso";
import { readFileSync } from "node:fs";
import { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, Header } from "docx";
import { marcadoresDoDocx, paragrafosDoDocx, preencherDocx, substituirTrechos, textoDoDocx } from "@/modules/contratos/fiscalizacao/documentos/docx";
import { NOMES_CAMPOS, marcadoresDesconhecidos } from "@/modules/contratos/fiscalizacao/documentos/campos";
describe("por extenso", () => {
  it("inteiros", () => {
    expect(inteiroPorExtenso(0)).toBe("zero");
    expect(inteiroPorExtenso(100)).toBe("cem");
    expect(inteiroPorExtenso(101)).toBe("cento e um");
    expect(inteiroPorExtenso(1000)).toBe("mil");
    expect(inteiroPorExtenso(1005)).toBe("mil e cinco");
    expect(inteiroPorExtenso(1100)).toBe("mil e cem");
    expect(inteiroPorExtenso(1234)).toBe("mil duzentos e trinta e quatro");
    expect(inteiroPorExtenso(12345)).toBe("doze mil trezentos e quarenta e cinco");
    expect(inteiroPorExtenso(2_000_000)).toBe("dois milhões");
    expect(inteiroPorExtenso(1_000_001)).toBe("um milhão e um");
  });
  it("reais", () => {
    expect(reaisPorExtenso(1_191_357)).toBe("onze mil novecentos e treze reais e cinquenta e sete centavos");
    expect(reaisPorExtenso(43_210)).toBe("quatrocentos e trinta e dois reais e dez centavos");
    expect(reaisPorExtenso(100)).toBe("um real");
    expect(reaisPorExtenso(1)).toBe("um centavo");
    expect(reaisPorExtenso(100_000_000)).toBe("um milhão de reais");
  });
  it("datas", () => {
    expect(dataPorExtenso(new Date("2026-12-21T00:00:00Z"))).toBe("21 de dezembro de 2026");
    expect(dataPorExtenso(new Date("2026-11-01T00:00:00Z"))).toBe("1º de novembro de 2026");
  });
});

const padrao = (nome: string) => readFileSync(new URL(`../../src/modules/contratos/fiscalizacao/documentos/padrao/${nome}.docx`, import.meta.url));

const dadosExemplo = () => {
  const d: Record<string, unknown> = {};
  for (const n of NOMES_CAMPOS) if (!n.includes(".")) d[n] = `<${n}>`;
  d.notas = [
    { numero: "1201", tipo: "NFS-e", emissao: "01/12/2026", valor_bruto: "26.104,33", valor_glosa: "0,00", valor_liquido: "26.104,33" },
    { numero: "1202", tipo: "NFS-e", emissao: "01/12/2026", valor_bruto: "12.345,67", valor_glosa: "432,10", valor_liquido: "11.913,57" },
  ];
  d.glosas = [];
  d.itens_verificacao = [{ pergunta: "FGTS recolhido?", documento: "Guia", resultado: "Conforme", observacao: "" }];
  return d;
};

describe("modelos .docx", () => {
  for (const nome of ["termo-recebimento-provisorio", "termo-recebimento-definitivo", "lista-verificacao", "relatorio-fiscalizacao"]) {
    it(`${nome}: só usa campos conhecidos e preenche tudo, inclusive cabeçalho, rodapé e tabela`, () => {
      const m = marcadoresDoDocx(padrao(nome));
      expect(m.length).toBeGreaterThan(5);
      expect(marcadoresDesconhecidos(m)).toEqual([]);
      const { arquivo, faltando } = preencherDocx(padrao(nome), dadosExemplo());
      expect(faltando).toEqual([]);
      const texto = textoDoDocx(arquivo);
      expect(texto).not.toContain("{{");
      expect(texto).toContain("<orgao>"); // cabeçalho
      expect(texto).toContain("<contrato_numero>"); // rodapé e corpo
    });
  }

  it("repete a linha da tabela para cada nota", () => {
    const { arquivo } = preencherDocx(padrao("termo-recebimento-provisorio"), dadosExemplo());
    const t = textoDoDocx(arquivo);
    expect(t).toContain("11.913,57");
    expect(t).toContain("26.104,33");
  });

  it("aponta marcador sem valor e marcador desconhecido", () => {
    const d = dadosExemplo();
    delete d.valor_liquido;
    expect(preencherDocx(padrao("termo-recebimento-provisorio"), d).faltando).toContain("valor_liquido");
    expect(marcadoresDesconhecidos(["valor_liquido", "valor_total_nota", "notas.numero"])).toEqual(["valor_total_nota"]);
  });

  it("troca trechos por marcadores mesmo com o texto quebrado em pedaços, mantendo tabela e cabeçalho", async () => {
    // Documento "real" de um mês anterior: o Word costuma quebrar o texto em vários runs
    const doc = new Document({
      sections: [
        {
          headers: { default: new Header({ children: [new Paragraph("Contrato 08/2024 – outubro de 2026")] }) },
          children: [
            new Paragraph({ children: [new TextRun("Recebo os serviços de "), new TextRun({ text: "outu", bold: true }), new TextRun({ text: "bro de 2026", bold: true }), new TextRun(", no valor de R$ 37.900,00.")] }),
            new Table({ rows: [new TableRow({ children: [new TableCell({ children: [new Paragraph("Nota 1150")] }), new TableCell({ children: [new Paragraph("R$ 37.900,00")] })] })] }),
          ],
        },
      ],
    });
    const original = await Packer.toBuffer(doc);
    const { arquivo, contagem } = substituirTrechos(original, [
      { trecho: "outubro de 2026", marcador: "mes_referencia" },
      { trecho: "R$ 37.900,00", marcador: "valor_liquido" },
      { trecho: "1150", marcador: "notas_lista" },
    ]);
    expect(contagem).toEqual({ "outubro de 2026": 2, "R$ 37.900,00": 2, "1150": 1 });
    expect(paragrafosDoDocx(arquivo)).toContain("Recebo os serviços de {{mes_referencia}}, no valor de {{valor_liquido}}.");
    expect(marcadoresDoDocx(arquivo)).toEqual(["mes_referencia", "notas_lista", "valor_liquido"]);
    const final = textoDoDocx(preencherDocx(arquivo, { mes_referencia: "novembro de 2026", valor_liquido: "R$ 38.017,90", notas_lista: "1201 e 1202" }).arquivo);
    // Nada do modelo original sobra no documento gerado
    for (const velho of ["outubro de 2026", "37.900,00", "1150"]) expect(final).not.toContain(velho);
    expect(final).toContain("Contrato 08/2024 – novembro de 2026");
  });
});
