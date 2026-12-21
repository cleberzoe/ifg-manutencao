import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { CAMPOS } from "../documentos/campos";
import { SISTEMA_MARCACAO_MODELO, VERSAO_MARCACAO_MODELO } from "./prompts/marcacao-modelo";
import { ErroIA, aceitaFallbackPadrao, clienteIA, exigirCotaIA, iaDisponivel, modeloIA, registrarExecucao } from "./cliente";

export const EsquemaMarcacaoIA = z.object({
  marcacoes: z.array(z.object({ trecho: z.string(), campo: z.string(), motivo: z.string() })),
});

export interface PropostaMarcacao {
  trecho: string;
  campo: string;
  motivo: string;
}

/** Só campos simples (as listas, como as notas, são montadas à mão no modelo). */
export const CAMPOS_MARCAVEIS = CAMPOS.filter((c) => !c.lista && !c.texto);
const NOMES_MARCAVEIS = new Set(CAMPOS_MARCAVEIS.map((c) => c.chave));

/**
 * Confere a resposta: o trecho precisa existir no texto do documento e o campo, no catálogo.
 * Trechos repetidos ficam uma vez só; o mais longo vem primeiro.
 */
export function filtrarPropostas(propostas: PropostaMarcacao[], texto: string): PropostaMarcacao[] {
  const vistos = new Set<string>();
  return propostas
    .map((p) => ({ trecho: p.trecho.trim(), campo: p.campo.trim(), motivo: p.motivo.trim().slice(0, 200) }))
    .filter((p) => {
      if (p.trecho.length < 2 || p.trecho.length > 300 || !NOMES_MARCAVEIS.has(p.campo) || !texto.includes(p.trecho) || vistos.has(p.trecho)) return false;
      vistos.add(p.trecho);
      return true;
    })
    .sort((a, b) => b.trecho.length - a.trecho.length);
}

export type ExecutorMarcacao = (pedido: string) => Promise<{ resposta: unknown; modelo: string; tokensEntrada: number; tokensSaida: number }>;

export const executorMarcacaoClaude: ExecutorMarcacao = async (pedido) => {
  const modelo = modeloIA();
  const r = await clienteIA().beta.messages.parse({
    model: modelo,
    max_tokens: 8_000,
    output_config: { effort: "medium", format: betaZodOutputFormat(EsquemaMarcacaoIA) },
    ...(aceitaFallbackPadrao(modelo) ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
    system: SISTEMA_MARCACAO_MODELO,
    messages: [{ role: "user", content: pedido }],
  });
  const tokens = { modelo: r.model, tokensEntrada: r.usage.input_tokens + (r.usage.cache_read_input_tokens ?? 0), tokensSaida: r.usage.output_tokens };
  if (r.stop_reason === "refusal") throw Object.assign(new ErroIA("A IA recusou o pedido."), tokens);
  if (r.stop_reason === "max_tokens") throw Object.assign(new ErroIA("A resposta da IA ficou incompleta."), tokens);
  return { resposta: r.parsed_output, ...tokens };
};

export function montarPedido(paragrafos: string[]) {
  const campos = CAMPOS_MARCAVEIS.map((c) => `- ${c.chave}: ${c.descricao} (ex.: ${c.exemplo})`).join("\n");
  const texto = paragrafos
    .map((p, i) => [i + 1, p.trim()] as const)
    .filter(([, p]) => p)
    .map(([i, p]) => `[${i}] ${p}`)
    .join("\n");
  return `Campos disponíveis:\n${campos}\n\n<documento>\n${texto.slice(0, 60_000)}\n</documento>\n\nAponte os trechos que devem virar marcadores.`;
}

const MSG_FALHA = "Não consegui sugerir os marcadores agora. Você pode indicar os trechos à mão.";

/** Pede à IA a proposta de marcação. Nada é aplicado sem a confirmação de quem envia o modelo. */
export async function proporMarcacao(
  paragrafos: string[],
  ctx: { usuarioId: string; entidadeId?: string },
  executor: ExecutorMarcacao = executorMarcacaoClaude,
): Promise<PropostaMarcacao[]> {
  if (!iaDisponivel() && executor === executorMarcacaoClaude) throw new ErroIA("A IA não está configurada. Indique os trechos à mão.");
  await exigirCotaIA();
  const inicio = Date.now();
  const base = { tarefa: "marcacao-modelo", promptVersao: VERSAO_MARCACAO_MODELO, entidade: "contratos.modelo", entidadeId: ctx.entidadeId ?? null, usuarioId: ctx.usuarioId };
  try {
    const r = await executor(montarPedido(paragrafos));
    const v = EsquemaMarcacaoIA.safeParse(r.resposta);
    await registrarExecucao({ ...base, modelo: r.modelo, tokensEntrada: r.tokensEntrada, tokensSaida: r.tokensSaida, duracaoMs: Date.now() - inicio, sucesso: v.success, erro: v.success ? null : "resposta fora do formato" });
    if (!v.success) throw new ErroIA(MSG_FALHA);
    return filtrarPropostas(v.data.marcacoes, paragrafos.join("\n"));
  } catch (e) {
    if (e instanceof ErroIA && "modelo" in e) {
      const t = e as ErroIA & { modelo: string; tokensEntrada: number; tokensSaida: number };
      await registrarExecucao({ ...base, modelo: t.modelo, tokensEntrada: t.tokensEntrada, tokensSaida: t.tokensSaida, duracaoMs: Date.now() - inicio, sucesso: false, erro: e.message });
      throw new ErroIA(MSG_FALHA);
    }
    if (e instanceof ErroIA) throw e;
    const erro = e instanceof Anthropic.APIError ? `API ${e.status ?? "sem status"}` : e instanceof Error ? e.name : "erro";
    await registrarExecucao({ ...base, modelo: modeloIA(), tokensEntrada: 0, tokensSaida: 0, duracaoMs: Date.now() - inicio, sucesso: false, erro });
    throw new ErroIA(MSG_FALHA);
  }
}
