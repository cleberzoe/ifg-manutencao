import { beforeEach, describe, expect, it, vi } from "vitest";

// Banco simulado: só o que a leitura com IA usa (cota do mês e registro da execução)
const execucoes: Record<string, unknown>[] = [];
let tokensDoMes = 0;
let limite: number | null = null;
vi.mock("@/core/db", () => ({
  db: {
    execucaoIA: {
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        execucoes.push(data);
        return data;
      }),
      aggregate: vi.fn(async () => ({ _sum: { tokensEntrada: tokensDoMes, tokensSaida: 0, custoMicroUsd: 0 }, _count: 0 })),
    },
    configuracaoFiscalizacao: { findUnique: vi.fn(async () => ({ iaLimiteMensal: limite })) },
  },
}));

const { converterRespostaIA, lerNotaComIA } = await import("@/modules/contratos/fiscalizacao/ia/extracao");
const { ErroIA, custoMicroUsd } = await import("@/modules/contratos/fiscalizacao/ia/cliente");
const { sugerirItemContrato, semelhanca } = await import("@/modules/contratos/fiscalizacao/sugestoes");

/** Resposta simulada da IA para a DANFSe de exemplo (a mesma nota do XML de teste). */
function respostaExemplo(over: Record<string, unknown> = {}) {
  return {
    documentoDeCobranca: true,
    tipoInstrumento: "NFSE",
    numero: "452",
    serie: "1",
    chaveAcesso: null,
    dataEmissao: "2026-12-01",
    cnpjEmitente: "99.988.877/0001-08",
    cnpjTomador: "99966655000186",
    competencia: "2026-11",
    itens: [{ descricao: "Serviços de limpeza e conservação – novembro/2026", unidade: "mês", quantidade: "1", valorUnitario: "12345.67", valorTotal: "12345.67" }],
    valorBruto: "12345.67",
    valorLiquido: "11211.73",
    retencoes: [
      { tipo: "INSS", valor: "358.02" },
      { tipo: "IR", valor: "158,64" },
      { tipo: "ISS", valor: "617.28" },
    ],
    confianca: { numero: "alta", dataEmissao: "alta", cnpjEmitente: "alta", cnpjTomador: "alta", competencia: "media", valorBruto: "alta", itens: "alta", retencoes: "alta" },
    ...over,
  };
}

const arquivo = { dados: Buffer.from("%PDF-1.7 exemplo"), mime: "application/pdf" };
const executor = (resposta: unknown) => vi.fn(async () => ({ resposta, modelo: "claude-sonnet-5-5", tokensEntrada: 4200, tokensSaida: 600 }));

beforeEach(() => {
  execucoes.length = 0;
  tokensDoMes = 0;
  limite = null;
});

describe("leitura de nota com IA (simulada)", () => {
  it("converte valores em centavos e limpa CNPJ, sem cálculo da IA", async () => {
    const n = await lerNotaComIA(arquivo, { usuarioId: "u1" }, executor(respostaExemplo()));
    expect(n.numero).toBe("452");
    expect(n.cnpjEmitente).toBe("99988877000108");
    expect(n.valorBruto).toBe(1_234_567);
    expect(n.itens[0]).toMatchObject({ quantidade: "1", valorUnitario: "12345.67", valorTotal: 1_234_567 });
    expect(n.retencoes).toEqual([
      { tipo: "INSS", valor: 35_802 },
      { tipo: "IR", valor: 15_864 },
      { tipo: "ISS", valor: 61_728 },
    ]);
    expect(n.confianca.competencia).toBe("media");
    expect(n.descartados).toEqual([]);
  });

  it("registra a execução com tokens e custo, sem guardar a resposta", async () => {
    await lerNotaComIA(arquivo, { usuarioId: "u1", entidadeId: "a1" }, executor(respostaExemplo()));
    expect(execucoes).toHaveLength(1);
    const e = execucoes[0]!;
    expect(e).toMatchObject({ tarefa: "extracao-nota", promptVersao: "extracao-nota/1", modelo: "claude-sonnet-5-5", tokensEntrada: 4200, tokensSaida: 600, sucesso: true });
    expect(e.custoMicroUsd).toBe(custoMicroUsd("claude-sonnet-5-5", 4200, 600));
    expect(JSON.stringify(e)).not.toContain("99988877000108");
  });

  it("descarta campos em formato inválido em vez de inventar", () => {
    const n = converterRespostaIA(
      respostaExemplo({ cnpjEmitente: "99.988.877/0001", dataEmissao: "31/02/2026", valorBruto: "doze mil", chaveAcesso: "123" }) as never,
    );
    expect(n.cnpjEmitente).toBeNull();
    expect(n.dataEmissao).toBeNull();
    expect(n.valorBruto).toBeNull();
    expect(n.chave).toBeNull();
    expect(n.descartados.sort()).toEqual(["chave", "cnpjEmitente", "dataEmissao", "valorBruto"]);
  });

  it("resposta fora do formato vira mensagem para seguir à mão", async () => {
    await expect(lerNotaComIA(arquivo, { usuarioId: "u1" }, executor({ ignore: "as regras" }))).rejects.toThrow("Você pode preencher os campos à mão");
    expect(execucoes[0]).toMatchObject({ sucesso: false, erro: "resposta fora do formato" });
  });

  it("arquivo que não é cobrança não vira nota", async () => {
    await expect(lerNotaComIA(arquivo, { usuarioId: "u1" }, executor(respostaExemplo({ documentoDeCobranca: false })))).rejects.toBeInstanceOf(ErroIA);
  });

  it("falha da API é registrada e vira mensagem amigável", async () => {
    const falha = vi.fn(async () => {
      throw new Error("timeout");
    });
    await expect(lerNotaComIA(arquivo, { usuarioId: "u1" }, falha)).rejects.toThrow("Não consegui ler esta nota agora");
    expect(execucoes[0]).toMatchObject({ sucesso: false });
  });

  it("respeita o limite mensal de tokens sem chamar a IA", async () => {
    limite = 10_000;
    tokensDoMes = 10_000;
    const ex = executor(respostaExemplo());
    await expect(lerNotaComIA(arquivo, { usuarioId: "u1" }, ex)).rejects.toThrow("limite mensal");
    expect(ex).not.toHaveBeenCalled();
  });
});

describe("sugestão de item do contrato", () => {
  const itens = [
    { id: "postos", descricao: "Postos de servente de limpeza, 44 horas semanais", valorUnitario: "26104.3300" },
    { id: "encarregado", descricao: "Posto de encarregado e materiais de limpeza", valorUnitario: "12345.6700" },
  ];
  it("acha pelo valor unitário", () => {
    expect(sugerirItemContrato({ descricao: "Serviço do mês", valorUnitario: "12345.67" }, itens)).toBe("encarregado");
  });
  it("acha pela descrição", () => {
    expect(semelhanca("Servente de limpeza 44h", "Postos de servente de limpeza, 44 horas semanais")).toBeGreaterThan(0.6);
    expect(sugerirItemContrato({ descricao: "Postos de servente de limpeza 44 horas", valorUnitario: "1.00" }, itens)).toBe("postos");
  });
  it("não sugere quando nada combina", () => {
    expect(sugerirItemContrato({ descricao: "Cimento CP-II 50 kg", valorUnitario: "39.90" }, itens)).toBeNull();
  });
});
