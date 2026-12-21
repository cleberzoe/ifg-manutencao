import { describe, expect, it, vi } from "vitest";

// Banco simulado: cota da IA, registro das execuções e lista de contratos (para a conferência)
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
    contrato: { findMany: vi.fn(async () => [{ numero: "03/2025" }, { numero: "12/2023" }]) },
  },
}));

const { filtrarPropostas, proporMarcacao } = await import("@/modules/contratos/fiscalizacao/ia/marcacao");
const { conferirTextos, sugerirTextosComIA } = await import("@/modules/contratos/fiscalizacao/ia/textos");
const { conferirDocumento, lerTextos } = await import("@/modules/contratos/fiscalizacao/documentos/servico");
const { ErroIA } = await import("@/modules/contratos/fiscalizacao/ia/cliente");

const TEXTO = "Recebo os serviços do Contrato nº 08/2024, prestados pela Limpeza Exemplo Ltda. em novembro de 2026, no valor de R$ 11.913,57.";

describe("marcação de modelos pela IA", () => {
  it("só aceita trechos que existem no texto e campos do catálogo", () => {
    const r = filtrarPropostas(
      [
        { trecho: "08/2024", campo: "contrato_numero", motivo: "número" },
        { trecho: "novembro de 2026", campo: "mes_referencia", motivo: "mês" },
        { trecho: "R$ 99,00", campo: "valor_liquido", motivo: "inventado" },
        { trecho: "Limpeza Exemplo Ltda.", campo: "campo_que_nao_existe", motivo: "x" },
        { trecho: "08/2024", campo: "contrato_numero", motivo: "repetido" },
        { trecho: "1202", campo: "notas", motivo: "lista não é marcável" },
      ],
      TEXTO,
    );
    expect(r.map((p) => p.trecho)).toEqual(["novembro de 2026", "08/2024"]);
  });

  it("chama a IA simulada, registra a execução e filtra a resposta", async () => {
    const antes = execucoes.length;
    const r = await proporMarcacao([TEXTO], { usuarioId: "u1" }, async () => ({
      resposta: { marcacoes: [{ trecho: "R$ 11.913,57", campo: "valor_liquido", motivo: "valor do termo" }, { trecho: "nada", campo: "x", motivo: "" }] },
      modelo: "claude-sonnet-5-5",
      tokensEntrada: 1000,
      tokensSaida: 100,
    }));
    expect(r).toEqual([{ trecho: "R$ 11.913,57", campo: "valor_liquido", motivo: "valor do termo" }]);
    expect(execucoes.length).toBe(antes + 1);
    expect(execucoes.at(-1)).toMatchObject({ tarefa: "marcacao-modelo", promptVersao: "marcacao-modelo/1", sucesso: true });
  });

  it("resposta fora do formato vira ErroIA com mensagem para seguir à mão", async () => {
    await expect(proporMarcacao([TEXTO], { usuarioId: "u1" }, async () => ({ resposta: { x: 1 }, modelo: "m", tokensEntrada: 1, tokensSaida: 1 }))).rejects.toBeInstanceOf(ErroIA);
  });
});

describe("textos sugeridos pela IA", () => {
  const ctx = {
    documento: "Termo de Recebimento Provisório",
    contrato: "08/2024",
    objeto: "Limpeza",
    empresa: "Limpeza Exemplo Ltda.",
    mes: "novembro de 2026",
    notas: [{ numero: "1202", valor_bruto: "12.345,67", valor_glosa: "432,10", valor_liquido: "11.913,57" }],
    glosas: [{ nota: "1202", valor: "R$ 432,10", motivo: "Posto descoberto", fundamento: "" }],
    valor_liquido: "R$ 11.913,57",
  };

  it("descarta o texto que cita valor que não está nas notas (nada calculado vem da IA)", () => {
    const r = conferirTextos(
      { resumo_execucao: "Serviços prestados; valor líquido de R$ 11.913,57.", ocorrencias: "Glosa de R$ 432,10 na nota 1202.", conclusao: "Total de R$ 12.777,77 recebido." },
      ctx,
    );
    expect(Object.keys(r.textos)).toEqual(["resumo_execucao", "ocorrencias"]);
    expect(r.descartados).toEqual(["conclusao"]);
  });

  it("usa a IA simulada sem chamar a API", async () => {
    const r = await sugerirTextosComIA(ctx, { usuarioId: "u1" }, async () => ({
      resposta: { resumo_execucao: "Os serviços foram prestados.", ocorrencias: "Não houve ocorrências no período.", conclusao: "Recebo provisoriamente." },
      modelo: "claude-sonnet-5-5",
      tokensEntrada: 500,
      tokensSaida: 80,
    }));
    expect(r.descartados).toEqual([]);
    expect(r.textos.ocorrencias).toBe("Não houve ocorrências no período.");
  });

  it("guarda quais textos vieram da IA e ignora chaves estranhas", () => {
    expect(lerTextos({ resumo_execucao: "a", outro: "x", _ia: ["resumo_execucao", "outro", 3] })).toEqual({
      textos: { resumo_execucao: "a", ocorrencias: "", conclusao: "" },
      ia: ["resumo_execucao"],
    });
  });
});

describe("conferência do documento gerado", () => {
  const base = {
    faltando: [] as string[],
    marcadores: ["contrato_numero", "mes_referencia", "valor_liquido"],
    trechosOriginais: ["outubro de 2026", "R$ 9.999,99"],
    valores: { contrato_numero: "08/2024", mes_referencia: "novembro de 2026" },
    contratoNumero: "08/2024",
    competencia: "2026-11",
    liquido: 1191357,
  };

  it("documento certo passa sem pendências", async () => {
    expect(await conferirDocumento(TEXTO, base)).toEqual([]);
  });

  it("aponta valor líquido diferente, mês errado, texto herdado do modelo e outro contrato", async () => {
    const texto = "Contrato 08/2024, mês de outubro de 2026, valor R$ 9.999,99. Ver também o contrato 03/2025.";
    const r = await conferirDocumento(texto, base);
    const msgs = r.map((v) => `${v.nivel}: ${v.mensagem}`).join("\n");
    expect(msgs).toMatch(/erro: O valor líquido das notas \(R\$ 11\.913,57\)/);
    expect(msgs).toMatch(/erro: O mês de referência \(novembro de 2026\)/);
    expect(msgs).toMatch(/erro: O documento ainda tem textos do modelo original: outubro de 2026; R\$ 9\.999,99/);
    expect(msgs).toMatch(/alerta: O texto cita o número de outro contrato: 03\/2025/);
  });

  it("marcador sem valor é erro; texto livre em branco é só alerta", async () => {
    const r = await conferirDocumento(TEXTO, { ...base, faltando: ["gestor_portaria", "resumo_execucao"] });
    expect(r).toEqual([
      expect.objectContaining({ nivel: "erro", mensagem: expect.stringContaining("gestor_portaria") }),
      expect.objectContaining({ nivel: "alerta", mensagem: expect.stringContaining("resumo_execucao") }),
    ]);
  });
});
