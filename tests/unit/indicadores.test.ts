import { describe, expect, it } from "vitest";
import { calcularIndicadores, formatarDuracao, mediana, paraCsv, resumoFila } from "@/modules/manutencao/indicadores";

const d = (h: number) => new Date(Date.UTC(2027, 2, 1) + h * 3_600_000);
const base = { categoria: "Elétrica", local: "Sala 101", nota: null, prazoEm: null, concluidoEm: null };

describe("indicadores", () => {
  it("calcula mediana, prazo e satisfação", () => {
    const r = calcularIndicadores([
      { ...base, status: "CONCLUIDO", createdAt: d(0), concluidoEm: d(2), prazoEm: d(4), nota: 5 },
      { ...base, status: "CONCLUIDO", createdAt: d(0), concluidoEm: d(10), prazoEm: d(4), nota: 4 },
      { ...base, status: "CONCLUIDO", createdAt: d(0), concluidoEm: d(6), local: "Sala 102" },
      { ...base, status: "RECEBIDO", createdAt: d(0), categoria: "Hidráulica" },
      { ...base, status: "DUPLICADO", createdAt: d(0), local: "Sala 999" },
    ]);
    expect(r.recebidos).toBe(5);
    expect(r.concluidos).toBe(3);
    expect(r.medianaHoras).toBe(6);
    expect(r.noPrazoPct).toBe(50);
    expect(r.satisfacaoMedia).toBe(4.5);
    expect(r.porLocal[0]).toEqual({ nome: "Sala 101", total: 3 });
    expect(r.porLocal.find((l) => l.nome === "Sala 999")).toBeUndefined();
    expect(r.porCategoria).toEqual([{ nome: "Elétrica", total: 3 }, { nome: "Hidráulica", total: 1 }]);
  });

  it("lida com período vazio", () => {
    const r = calcularIndicadores([]);
    expect(r.medianaHoras).toBeNull();
    expect(r.noPrazoPct).toBeNull();
    expect(r.satisfacaoMedia).toBeNull();
    expect(mediana([3, 1])).toBe(2);
  });

  it("resume a fila e os vencidos", () => {
    const f = resumoFila([{ status: "RECEBIDO", prazoEm: d(-1) }, { status: "AGUARDANDO", prazoEm: null }], d(0));
    expect(f).toMatchObject({ total: 2, vencidos: 1 });
    expect(f.porStatus.AGUARDANDO).toBe(1);
  });

  it("formata duração", () => {
    expect(formatarDuracao(0.5)).toBe("30 min");
    expect(formatarDuracao(5)).toBe("5 h");
    expect(formatarDuracao(52)).toBe("2 dias e 4 h");
    expect(formatarDuracao(null)).toBe("–");
  });

  it("gera CSV seguro para planilhas", () => {
    const csv = paraCsv(["A", "B"], [["=SOMA(1)", 'tem "aspas"; e ponto e vírgula']]);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain("'=SOMA(1)");
    expect(csv).toContain('"tem ""aspas""; e ponto e vírgula"');
  });
});
