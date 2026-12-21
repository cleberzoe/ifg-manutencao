import { describe, expect, it, vi } from "vitest";

const execucoes: Record<string, unknown>[] = [];
vi.mock("@/core/db", () => ({
  db: {
    execucaoIA: {
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        execucoes.push(data);
        return data;
      }),
      aggregate: vi.fn(async () => ({ _sum: { tokensEntrada: 0, tokensSaida: 0, custoMicroUsd: 0 }, _count: 0 })),
    },
    configuracaoFiscalizacao: { findUnique: vi.fn(async () => ({ iaLimiteMensal: null })) },
  },
}));

const { conferirDocumentoComIA, filtrarAchados, mascararCpf } = await import("@/modules/contratos/fiscalizacao/ia/verificacao");
const { juntarSugestoes } = await import("@/modules/contratos/fiscalizacao/documentos/verificacao");
const { ErroIA } = await import("@/modules/contratos/fiscalizacao/ia/cliente");

const ctx = {
  contrato: "08/2024",
  empresa: "Limpeza Exemplo Serviços Ltda.",
  cnpj: "99.988.877/0001-08",
  mes: "novembro de 2026",
  dataReferencia: "21/12/2026",
  itens: [
    { numero: 1, pergunta: "A empresa mantém a regularidade fiscal?", documento: "SICAF ou certidões" },
    { numero: 2, pergunta: "O FGTS do mês foi recolhido?", documento: "Guia do FGTS" },
  ],
};
const pdf = { dados: Buffer.from("%PDF-1.4"), mime: "application/pdf" };

describe("Lista de Verificação com IA", () => {
  it("mascara CPF com e sem pontuação", () => {
    expect(mascararCpf("Empregada CPF 123.456.789-09 e 98765432100")).toBe("Empregada CPF ***.***.***-** e ***.***.***-**");
  });

  it("sem fonte (página ou trecho), o item fica para o fiscal; item inexistente é descartado", () => {
    const r = filtrarAchados(
      [
        { item: 1, resultado: "CONFORME", observacao: "CND federal válida até 15/02/2027.", pagina: 1, trecho: "Válida até 15/02/2027" },
        { item: 2, resultado: "CONFORME", observacao: "Guia paga.", pagina: 0, trecho: "Pago" },
        { item: 2, resultado: "CONFORME", observacao: "Guia paga.", pagina: 2, trecho: "" },
        { item: 9, resultado: "NAO_CONFORME", observacao: "x", pagina: 1, trecho: "abc" },
      ],
      ctx,
    );
    expect(r).toEqual([{ item: 1, resultado: "CONFORME", observacao: "CND federal válida até 15/02/2027.", pagina: 1, trecho: "Válida até 15/02/2027" }]);
  });

  it("“Não conforme” de outro documento não é apagado por um “Conforme”", () => {
    const novas = juntarSugestoes(
      [
        { ordem: 1, sugestao: "NAO_CONFORME" },
        { ordem: 2, sugestao: null },
      ],
      [
        { item: 1, resultado: "CONFORME", observacao: "", pagina: 1, trecho: "abc" },
        { item: 2, resultado: "CONFORME", observacao: "", pagina: 1, trecho: "abc" },
      ],
    );
    expect([...novas.keys()]).toEqual([2]);
  });

  it("confere com a IA simulada, registra a execução e mascara CPF no trecho", async () => {
    const r = await conferirDocumentoComIA(pdf, ctx, { usuarioId: "u1", entidadeId: "f1" }, async (_a, pedido) => {
      expect(pedido).toContain("1. A empresa mantém a regularidade fiscal?");
      expect(pedido).toContain("21/12/2026");
      return {
        resposta: { achados: [{ item: 2, resultado: "NAO_CONFORME", observacao: "Guia de outubro, não de novembro.", pagina: 3, trecho: "Competência 10/2026 – CPF 123.456.789-09" }] },
        modelo: "claude-sonnet-5-5",
        tokensEntrada: 3000,
        tokensSaida: 200,
      };
    });
    expect(r).toEqual([{ item: 2, resultado: "NAO_CONFORME", observacao: "Guia de outubro, não de novembro.", pagina: 3, trecho: "Competência 10/2026 – CPF ***.***.***-**" }]);
    expect(execucoes.at(-1)).toMatchObject({ tarefa: "verificacao-documentos", promptVersao: "verificacao-documentos/1", sucesso: true, entidadeId: "f1" });
  });

  it("arquivo que não é PDF nem imagem não vai para a IA", async () => {
    await expect(conferirDocumentoComIA({ dados: Buffer.from("x"), mime: "application/zip" }, ctx, { usuarioId: "u1" }, async () => ({ resposta: {}, modelo: "m", tokensEntrada: 0, tokensSaida: 0 }))).rejects.toBeInstanceOf(ErroIA);
  });
});
