import Anthropic from "@anthropic-ai/sdk";
import { db } from "@/core/db";

/**
 * Acesso à Claude API, só no servidor. Sem ANTHROPIC_API_KEY, tudo funciona em modo manual.
 * O SDK já repete as chamadas com espera crescente em 429, 529 e erros de rede (maxRetries).
 */
export const iaDisponivel = () => !!process.env.ANTHROPIC_API_KEY?.trim();

/** Modelo padrão (extração e textos) e um mais barato para tarefas simples. */
export const modeloIA = () => process.env.IA_MODELO?.trim() || "claude-sonnet-5-5";
export const modeloIASimples = () => process.env.IA_MODELO_SIMPLES?.trim() || "claude-haiku-5-5";

/** Tempo limite de cada tentativa. Com 2 repetições, a chamada fica bem abaixo dos 300 s da Vercel. */
export const TEMPO_LIMITE_IA_MS = 75_000;

let cliente: Anthropic | undefined;
export function clienteIA(): Anthropic {
  cliente ??= new Anthropic({ timeout: TEMPO_LIMITE_IA_MS, maxRetries: 2 });
  return cliente;
}

/** Modelos com recuperação no próprio servidor quando um filtro de segurança recusa o pedido. */
export const aceitaFallbackPadrao = (modelo: string) => /^claude-(sonnet-5-5|opus-5-5|opus-5|fable-5)/.test(modelo);

/** Preço por milhão de tokens (US$), entrada e saída. Tabela de 03/11/2026; serve só para estimar. */
const PRECOS: Record<string, [number, number]> = {
  "claude-sonnet-5-5": [2, 10],
  "claude-sonnet-5": [2, 10],
  "claude-opus-5-5": [4, 20],
  "claude-haiku-5-5": [0.1, 0.5],
};

/** Custo estimado em milionésimos de dólar (US$ por milhão de tokens × tokens). */
export function custoMicroUsd(modelo: string, entrada: number, saida: number): number {
  const [pe, ps] = PRECOS[modelo] ?? PRECOS["claude-sonnet-5-5"]!;
  return Math.round(entrada * pe + saida * ps);
}

export class ErroIA extends Error {}

export const MSG_IA_INDISPONIVEL = "Não consegui ler esta nota agora. Você pode preencher os campos à mão.";

/** Primeiro dia do mês corrente (UTC). */
function inicioDoMes(agora = new Date()) {
  return new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth(), 1));
}

/** Tokens usados no mês e o limite configurado (null = sem limite). */
export async function usoDoMes() {
  const [soma, cfg] = await Promise.all([
    db.execucaoIA.aggregate({ where: { createdAt: { gte: inicioDoMes() } }, _sum: { tokensEntrada: true, tokensSaida: true, custoMicroUsd: true }, _count: true }),
    db.configuracaoFiscalizacao.findUnique({ where: { id: "geral" }, select: { iaLimiteMensal: true } }),
  ]);
  const tokens = (soma._sum.tokensEntrada ?? 0) + (soma._sum.tokensSaida ?? 0);
  return { tokens, custoMicroUsd: soma._sum.custoMicroUsd ?? 0, chamadas: soma._count, limite: cfg?.iaLimiteMensal ?? null };
}

export async function exigirCotaIA() {
  const u = await usoDoMes();
  if (u.limite !== null && u.tokens >= u.limite)
    throw new ErroIA("O limite mensal de uso da IA foi atingido. Preencha os campos à mão ou peça à gestão de contratos para ajustar o limite.");
}

export interface RegistroExecucao {
  tarefa: string;
  promptVersao: string;
  modelo: string;
  tokensEntrada: number;
  tokensSaida: number;
  duracaoMs: number;
  sucesso: boolean;
  erro?: string | null;
  entidade?: string | null;
  entidadeId?: string | null;
  usuarioId?: string | null;
}

export async function registrarExecucao(r: RegistroExecucao) {
  await db.execucaoIA.create({ data: { ...r, erro: r.erro?.slice(0, 300) ?? null, custoMicroUsd: custoMicroUsd(r.modelo, r.tokensEntrada, r.tokensSaida) } });
}

export const ROTULO_TAREFA: Record<string, string> = {
  "extracao-nota": "Leitura de notas",
  "marcacao-modelo": "Marcação de modelos",
  "textos-documento": "Textos dos documentos",
  "verificacao-documentos": "Lista de Verificação",
};

/** Consumo por tarefa no mês e por mês (últimos 6), para o painel da gestão de contratos. */
export async function usoDetalhado(agora = new Date()) {
  const desde = new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth() - 5, 1));
  const execs = await db.execucaoIA.findMany({
    where: { createdAt: { gte: desde } },
    select: { tarefa: true, tokensEntrada: true, tokensSaida: true, custoMicroUsd: true, sucesso: true, createdAt: true },
  });
  const mesAtual = inicioDoMes(agora);
  const porTarefa = new Map<string, { chamadas: number; falhas: number; tokens: number; custoMicroUsd: number }>();
  const porMes = new Map<string, { chamadas: number; tokens: number; custoMicroUsd: number }>();
  for (const e of execs) {
    const tokens = e.tokensEntrada + e.tokensSaida;
    const mes = e.createdAt.toISOString().slice(0, 7);
    const m = porMes.get(mes) ?? { chamadas: 0, tokens: 0, custoMicroUsd: 0 };
    porMes.set(mes, { chamadas: m.chamadas + 1, tokens: m.tokens + tokens, custoMicroUsd: m.custoMicroUsd + e.custoMicroUsd });
    if (e.createdAt < mesAtual) continue;
    const t = porTarefa.get(e.tarefa) ?? { chamadas: 0, falhas: 0, tokens: 0, custoMicroUsd: 0 };
    porTarefa.set(e.tarefa, { chamadas: t.chamadas + 1, falhas: t.falhas + (e.sucesso ? 0 : 1), tokens: t.tokens + tokens, custoMicroUsd: t.custoMicroUsd + e.custoMicroUsd });
  }
  return {
    porTarefa: [...porTarefa.entries()].map(([tarefa, v]) => ({ tarefa, rotulo: ROTULO_TAREFA[tarefa] ?? tarefa, ...v })).sort((a, b) => b.tokens - a.tokens),
    porMes: [...porMes.entries()].map(([mes, v]) => ({ mes, ...v })).sort((a, b) => b.mes.localeCompare(a.mes)),
  };
}
