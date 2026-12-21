import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { centavosDeTexto, formatarCentavos, glosaPercentual, multiplicarCentavos, totaisDaNota, valorDaGlosa } from "@/modules/contratos/fiscalizacao/calculos";
import { feriadosNacionais, pascoa, prazosPagamento, somarDiasUteis, LIMITE_PEQUENOS_CREDORES_2026 } from "@/modules/contratos/fiscalizacao/prazos";
import { chaveNfeValida, conferirNota } from "@/modules/contratos/fiscalizacao/validacoes";
import { lerXmlNota, ErroLeituraXml } from "@/modules/contratos/fiscalizacao/parsers/xml";
import { formatarDia, lerDia } from "@/modules/contratos/datas";

const d = (s: string) => lerDia(s)!;
const fixture = (n: string) => readFileSync(join(__dirname, "fixtures", n), "utf8");

describe("glosa e valor líquido", () => {
  it("3,5% sobre R$ 12.345,67 dá R$ 432,10 e líquido de R$ 11.913,57", () => {
    const glosa = glosaPercentual(1_234_567, "3,5");
    expect(glosa).toBe(43_210);
    const t = totaisDaNota({ valorBruto: 1_234_567, juros: 0, multa: 0, glosas: [{ valor: glosa }] });
    expect(formatarCentavos(t.glosa)).toBe("432,10");
    expect(formatarCentavos(t.liquido)).toBe("11.913,57");
  });
  it("faturado + juros + multa − glosa", () => {
    expect(totaisDaNota({ valorBruto: 10_000, juros: 150, multa: 50, glosas: [{ valor: 1_000 }, { valor: 200 }] }).liquido).toBe(9_000);
  });
  it("glosa por valor não pode passar da base", () => {
    expect(valorDaGlosa({ modo: "VALOR", valorInformado: 500 }, 1_000)).toBe(500);
    expect(() => valorDaGlosa({ modo: "VALOR", valorInformado: 1_500 }, 1_000)).toThrow();
  });
  it("lê e multiplica valores sem erro de arredondamento", () => {
    expect(centavosDeTexto("R$ 12.345,67")).toBe(1_234_567);
    expect(centavosDeTexto("0,1")).toBe(10);
    expect(centavosDeTexto("abc")).toBeNull();
    expect(multiplicarCentavos("40.0000", "12.5000")).toBe(50_000);
    expect(multiplicarCentavos("3", "0.1")).toBe(30);
  });
});

describe("prazo de pagamento (IN 77/2022)", () => {
  it("calcula a Páscoa e os feriados nacionais", () => {
    expect(formatarDia(pascoa(2027))).toBe("28/03/2027");
    expect(feriadosNacionais(2027).has("2027-03-26")).toBe(true); // Paixão de Cristo
    expect(feriadosNacionais(2026).has("2026-11-20")).toBe(true); // Consciência Negra
  });
  it("conta dias úteis pulando fim de semana e feriado", () => {
    // 18/12/2026 (sexta) + 5 dias úteis: 21, 22, 23, 24 e 28 (25 é Natal)
    expect(formatarDia(somarDiasUteis(d("2026-12-18"), 5))).toBe("28/12/2026");
  });
  it("5 dias úteis até o limite de pequenos credores, 10 acima", () => {
    const pequeno = prazosPagamento({ recebimento: d("2026-12-01"), liquidacao: d("2026-12-03"), valorContratacaoCentavos: 5_000_000, limitePequenosCredoresCentavos: LIMITE_PEQUENOS_CREDORES_2026 });
    expect(pequeno.dias).toBe(5);
    expect(formatarDia(pequeno.limitePagamento!)).toBe("10/12/2026");
    const grande = prazosPagamento({
      recebimento: d("2026-12-01"),
      liquidacao: d("2026-12-03"),
      valorContratacaoCentavos: 46_140_000,
      limitePequenosCredoresCentavos: LIMITE_PEQUENOS_CREDORES_2026,
      prazoTermoReferenciaDias: 30,
    });
    expect(grande.dias).toBe(10);
    expect(formatarDia(grande.limitePagamento!)).toBe("17/12/2026");
    expect(grande.divergente).toBe(true);
  });
});

describe("leitura do XML", () => {
  it("NFS-e do padrão nacional", () => {
    const n = lerXmlNota(fixture("nfse-nacional.xml"));
    expect(n.tipoInstrumento).toBe("NFSE");
    expect(n.numero).toBe("452");
    expect(n.competencia).toBe("2026-11");
    expect(n.dataEmissao).toBe("2026-12-01");
    expect(n.valorBruto).toBe(1_234_567);
    expect(n.cnpjEmitente).toBe("99988877000108");
    expect(n.retencoes).toEqual([
      { tipo: "INSS", valor: 35_802 },
      { tipo: "IR", valor: 15_864 },
      { tipo: "ISS", valor: 61_728 },
    ]);
    expect(n.valorLiquido).toBe(1_121_173);
  });
  it("NF-e de material, com itens e chave válida", () => {
    const n = lerXmlNota(fixture("nfe.xml"));
    expect(n.tipoInstrumento).toBe("NFE");
    expect(n.itens).toHaveLength(2);
    expect(n.valorBruto).toBe(85_900);
    expect(chaveNfeValida(n.chave!)).toBe(true);
    expect(chaveNfeValida(n.chave!.slice(0, 43) + "9")).toBe(false);
  });
  it("XML que não é nota", () => {
    expect(() => lerXmlNota("<html><body>oi</body></html>")).toThrow(ErroLeituraXml);
  });
});

describe("conferência da nota", () => {
  const ctx = {
    cnpjFornecedor: "99988877000108",
    cnpjsTomador: ["99966655000186"],
    vigenciaInicio: d("2026-01-01"),
    vigenciaFim: d("2026-12-31"),
    competenciasFiscalizacao: ["2026-11"],
    contratoTemItens: true,
  };
  it("nota certa não tem erro", () => {
    const n = lerXmlNota(fixture("nfse-nacional.xml"));
    const r = conferirNota({ ...n, dataEmissao: d(n.dataEmissao), itens: n.itens.map((i) => ({ ...i, contratoItemId: "x" })) }, ctx);
    expect(r).toEqual([]);
  });
  it("aponta CNPJ de outra empresa, soma diferente e competência fora da vigência", () => {
    const r = conferirNota(
      { tipoInstrumento: "NFSE", cnpjEmitente: "99966655000186", competencia: "2027-02", dataEmissao: d("2027-02-01"), valorBruto: 1000, itens: [{ valorTotal: 900, contratoItemId: "x" }] },
      ctx,
    );
    expect(r.map((x) => x.campo)).toEqual(["cnpjEmitente", "valorBruto", "competencia", "competencia"]);
  });
  it("nota repetida", () => {
    const r = conferirNota({ tipoInstrumento: "NFSE", cnpjEmitente: "99988877000108", dataEmissao: d("2026-11-01"), valorBruto: 0, itens: [] }, { ...ctx, duplicada: { numero: "452", contrato: "08/2024" } });
    expect(r.some((x) => x.campo === "numero" && x.nivel === "erro")).toBe(true);
  });
});
