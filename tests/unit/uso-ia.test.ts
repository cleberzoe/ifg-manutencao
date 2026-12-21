import { describe, expect, it, vi } from "vitest";

const d = (s: string) => new Date(s);
vi.mock("@/core/db", () => ({
  db: {
    execucaoIA: {
      findMany: vi.fn(async () => [
        { tarefa: "extracao-nota", tokensEntrada: 4000, tokensSaida: 500, custoMicroUsd: 13000, sucesso: true, createdAt: d("2026-12-10T12:00:00Z") },
        { tarefa: "extracao-nota", tokensEntrada: 3000, tokensSaida: 0, custoMicroUsd: 6000, sucesso: false, createdAt: d("2026-12-11T12:00:00Z") },
        { tarefa: "verificacao-documentos", tokensEntrada: 8000, tokensSaida: 700, custoMicroUsd: 23000, sucesso: true, createdAt: d("2026-12-12T12:00:00Z") },
        { tarefa: "extracao-nota", tokensEntrada: 1000, tokensSaida: 100, custoMicroUsd: 3000, sucesso: true, createdAt: d("2026-11-30T12:00:00Z") },
      ]),
    },
  },
}));

const { usoDetalhado } = await import("@/modules/contratos/fiscalizacao/ia/cliente");

describe("painel de consumo da IA", () => {
  it("soma por uso no mês e por mês", async () => {
    const r = await usoDetalhado(d("2026-12-21T12:00:00Z"));
    expect(r.porTarefa).toEqual([
      { tarefa: "verificacao-documentos", rotulo: "Lista de Verificação", chamadas: 1, falhas: 0, tokens: 8700, custoMicroUsd: 23000 },
      { tarefa: "extracao-nota", rotulo: "Leitura de notas", chamadas: 2, falhas: 1, tokens: 7500, custoMicroUsd: 19000 },
    ]);
    expect(r.porMes).toEqual([
      { mes: "2026-12", chamadas: 3, tokens: 16200, custoMicroUsd: 42000 },
      { mes: "2026-11", chamadas: 1, tokens: 1100, custoMicroUsd: 3000 },
    ]);
  });
});
