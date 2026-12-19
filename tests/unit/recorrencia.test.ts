import { describe, expect, it } from "vitest";
import { ocorrencias, proximaData } from "@/modules/manutencao/recorrencia";
import { gerarIcal } from "@/modules/manutencao/servicos/agenda";

const d = (s: string) => new Date(`${s}T12:00:00Z`);

describe("recorrência de serviços preventivos", () => {
  it("avança dias, semanas, meses e anos", () => {
    expect(proximaData(d("2027-01-10"), "DIARIA", 3).toISOString().slice(0, 10)).toBe("2027-01-13");
    expect(proximaData(d("2027-01-10"), "SEMANAL", 2).toISOString().slice(0, 10)).toBe("2027-01-24");
    expect(proximaData(d("2027-01-10"), "MENSAL", 6).toISOString().slice(0, 10)).toBe("2027-07-10");
    expect(proximaData(d("2027-01-10"), "ANUAL", 1).toISOString().slice(0, 10)).toBe("2028-01-10");
  });
  it("mês curto não faz o dia escorregar", () => {
    const datas = ocorrencias(d("2027-01-31"), "MENSAL", 1, d("2027-01-01"), d("2027-05-01")).map((x) => x.toISOString().slice(0, 10));
    expect(datas).toEqual(["2027-01-31", "2027-02-28", "2027-03-31", "2027-04-30"]);
  });
  it("gera iCal válido com os eventos", () => {
    const ics = gerarIcal(
      [{ id: "1", tipo: "ordem", titulo: "Limpeza, caixa d'água", inicio: d("2027-02-01"), fim: d("2027-02-01"), diaInteiro: false, local: "Bloco A", situacao: "Prevista", href: "/x" }],
      "https://ex.org",
    );
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("SUMMARY:Limpeza\\, caixa d'água");
    expect(ics).toContain("DTSTART:20270201T120000Z");
    expect(ics.split("\r\n").every((l) => l.length <= 75)).toBe(true);
  });
});
