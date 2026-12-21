import { describe, expect, it } from "vitest";
import { valorDoCampo, type ContextoGuia } from "@/modules/contratos/fiscalizacao/guia/origens";
import { GUIA_PADRAO } from "@/modules/contratos/fiscalizacao/guia/padrao";
import { NOMES_ORIGENS } from "@/modules/contratos/fiscalizacao/guia/origens";

const d = (s: string) => new Date(`${s}T00:00:00Z`);
const ctx: ContextoGuia = {
  tipoLista: "Prestação de serviços",
  instrumento: "Nota Fiscal de Serviço Eletrônica",
  numero: "1202",
  serie: null,
  chave: "1".repeat(50),
  ehNfe: false,
  emissao: d("2026-12-01"),
  arquivoNome: "nfse-1202.pdf",
  itens: [{ item: "2 – Posto de encarregado", descricao: "Encarregado", quantidade: "1", valorUnitario: "12345,67" }],
  juros: 0,
  multa: 0,
  glosa: 43210,
  faturado: 1234567,
  liquido: 1191357,
  processoPagamento: "23000.009999/2026-01",
  referencias: [{ competencia: "2026-11", valor: 1234567 }],
  empenhos: [{ numero: "2026NE000123", subelemento: "37", saldo: 23070000, maisRecente: true }],
  retencoes: [{ tipo: "INSS", valor: 135802 }],
  recebimento: d("2026-12-18"),
  liquidacao: null,
  limitePagamento: d("2027-01-19"),
  limiteTermoReferencia: null,
  diasPrazo: 10,
  atestadoPor: "Ana Gestora",
  glosasTexto: "Posto descoberto",
  mes: "novembro de 2026",
};

describe("guia do Contratos.gov.br", () => {
  it("glosa de 3,5% em R$ 12.345,67: os mesmos R$ 432,10 e R$ 11.913,57 do sistema, sem símbolo de moeda", () => {
    expect(valorDoCampo("glosa", ctx).valor).toBe("432,10");
    expect(valorDoCampo("valor_liquido", ctx).valor).toBe("11.913,57");
    expect(valorDoCampo("valor_faturado", ctx).valor).toBe("12.345,67");
  });

  it("datas em dd/mm/aaaa e chave só para NF-e", () => {
    expect(valorDoCampo("data_emissao", ctx).valor).toBe("01/12/2026");
    expect(valorDoCampo("data_limite_pagamento", ctx).valor).toBe("19/01/2027");
    expect(valorDoCampo("chave_nfe", ctx).valor).toBeNull();
    expect(valorDoCampo("chave_nfe", { ...ctx, ehNfe: true, chave: "3".repeat(44) }).valor).toBe("3".repeat(44));
  });

  it("empenho mais recente destacado, com o valor a lançar", () => {
    const v = valorDoCampo("empenhos", ctx);
    expect(v.linhas?.[0]).toEqual({ rotulo: "Mais recente: subelemento 37, saldo 230.700,00", valor: "2026NE000123" });
    expect(v.nota).toContain("11.913,57");
  });

  it("o guia inicial usa só origens conhecidas e tem as 6 abas", () => {
    expect(GUIA_PADRAO.abas).toHaveLength(6);
    expect(GUIA_PADRAO.campos.every((c) => NOMES_ORIGENS.includes(c.origem))).toBe(true);
    expect(new Set(GUIA_PADRAO.campos.map((c) => c.aba))).toEqual(new Set([1, 2, 3, 4, 5, 6]));
  });
});
