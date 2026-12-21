import { describe, expect, it } from "vitest";
import { descreverPrazo, lerDia, lerMoeda, lerPercentual, somarMesesCal, formatarDia, hoje } from "@/modules/contratos/datas";
import { diaDeAvisar, marcosIniciais, proximaProrrogacao, proximaRevisao, proximoAniversario, urgencia } from "@/modules/contratos/regras";

const d = (s: string) => lerDia(s)!;

describe("datas dos contratos", () => {
  it("lê e mostra datas sem mudar o dia por causa do fuso", () => {
    expect(formatarDia(d("2026-03-01"))).toBe("01/03/2026");
    expect(lerDia("2026-02-30")).toBeNull();
    expect(lerDia("")).toBeNull();
  });
  it("hoje segue o calendário de Brasília", () => {
    expect(formatarDia(hoje(new Date("2026-12-22T01:30:00Z")))).toBe("21/12/2026");
  });
  it("soma meses respeitando o fim do mês", () => {
    expect(formatarDia(somarMesesCal(d("2026-01-31"), 1))).toBe("28/02/2026");
  });
  it("lê valores e percentuais no formato brasileiro", () => {
    expect(lerMoeda("R$ 38.450,00")).toBe("38450.00");
    expect(lerMoeda("1234.5")).toBe("1234.5");
    expect(lerMoeda("abc")).toBeNull();
    expect(lerPercentual("4,62%")).toBe("4.62");
  });
  it("descreve o prazo", () => {
    expect(descreverPrazo(1)).toBe("faltam 1 dia");
    expect(descreverPrazo(-3)).toBe("passou há 3 dias");
    expect(descreverPrazo(0)).toBe("é hoje");
  });
});

describe("regras dos contratos", () => {
  it("próximo aniversário da data-base", () => {
    expect(formatarDia(proximoAniversario(d("2025-01-30"), d("2026-12-21")))).toBe("30/01/2027");
    expect(formatarDia(proximoAniversario(d("2025-03-01"), d("2025-03-01")))).toBe("01/03/2026");
  });
  it("cria prorrogação e repactuação para serviço com mão de obra exclusiva", () => {
    const m = marcosIniciais(
      { tipo: "SERVICO_DEDICACAO_EXCLUSIVA", vigenciaInicio: d("2026-03-01"), vigenciaFim: d("2027-03-01"), prorrogavel: true, vigenciaMaxima: null, dataBase: d("2026-01-01") },
      d("2026-03-01"),
    );
    expect(m.map((x) => [x.tipo, formatarDia(x.dataPrevista)])).toEqual([
      ["PRORROGACAO", "01/03/2027"],
      ["REPACTUACAO", "01/01/2027"],
    ]);
  });
  it("reajuste por índice para os demais e nada além do limite", () => {
    expect(proximaRevisao({ tipo: "SERVICO_CONTINUO", vigenciaInicio: d("2026-03-01"), vigenciaFim: d("2027-03-01"), dataBase: null }, d("2026-03-01"))?.tipo).toBe("REAJUSTE");
    // Aniversário depois do fim da vigência: não cria
    expect(proximaRevisao({ tipo: "SERVICO_CONTINUO", vigenciaInicio: d("2026-03-01"), vigenciaFim: d("2027-02-01"), dataBase: null }, d("2026-03-01"))).toBeNull();
    expect(proximaProrrogacao({ prorrogavel: true, vigenciaFim: d("2036-03-01"), vigenciaMaxima: d("2036-03-01") })).toBeNull();
    expect(proximaProrrogacao({ prorrogavel: false, vigenciaFim: d("2027-03-01"), vigenciaMaxima: null })).toBeNull();
  });
  it("urgência e dias de aviso", () => {
    expect(urgencia(-1)).toBe("passou");
    expect(urgencia(30)).toBe("critico");
    expect(urgencia(61)).toBe("proximo");
    expect(urgencia(200)).toBe("tranquilo");
    expect(diaDeAvisar(120)).toBe(true);
    expect(diaDeAvisar(119)).toBe(false);
  });
});
