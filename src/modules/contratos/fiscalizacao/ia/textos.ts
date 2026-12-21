import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { SISTEMA_TEXTOS_DOCUMENTO, VERSAO_TEXTOS_DOCUMENTO } from "./prompts/textos-documento";
import { ErroIA, aceitaFallbackPadrao, clienteIA, exigirCotaIA, iaDisponivel, modeloIA, registrarExecucao } from "./cliente";

export const EsquemaTextosIA = z.object({ resumo_execucao: z.string(), ocorrencias: z.string(), conclusao: z.string() });
export type TextosIA = z.infer<typeof EsquemaTextosIA>;

/** O que vai para a IA: só o necessário (sem CPF, sem SIAPE, sem arquivos). */
export interface ContextoTextos {
  documento: string;
  contrato: string;
  objeto: string;
  empresa: string;
  mes: string;
  notas: { numero: string; valor_bruto: string; valor_glosa: string; valor_liquido: string }[];
  glosas: { nota: string; valor: string; motivo: string; fundamento: string }[];
  valor_liquido: string;
}

/** Qualquer quantia no formato brasileiro ("432,10", "R$ 11.913,57"). */
const RE_VALOR = /\d{1,3}(?:\.\d{3})*,\d{2}/g;

/**
 * Regra de ouro: nenhum valor sai da IA. Todo "R$ x" do texto precisa estar nos dados enviados;
 * se não estiver, o texto é descartado e o campo fica para o fiscal escrever.
 */
export function conferirTextos(t: TextosIA, ctx: ContextoTextos): { textos: Partial<TextosIA>; descartados: string[] } {
  const conhecidos = new Set(JSON.stringify(ctx).match(RE_VALOR) ?? []);
  const textos: Partial<TextosIA> = {};
  const descartados: string[] = [];
  for (const [k, v] of Object.entries(t) as [keyof TextosIA, string][]) {
    const limpo = v.trim().slice(0, 3000);
    if (!limpo) continue;
    if ((limpo.match(RE_VALOR) ?? []).some((x) => !conhecidos.has(x))) descartados.push(k);
    else textos[k] = limpo;
  }
  return { textos, descartados };
}

export type ExecutorTextos = (pedido: string) => Promise<{ resposta: unknown; modelo: string; tokensEntrada: number; tokensSaida: number }>;

export const executorTextosClaude: ExecutorTextos = async (pedido) => {
  const modelo = modeloIA();
  const r = await clienteIA().beta.messages.parse({
    model: modelo,
    max_tokens: 4_000,
    output_config: { effort: "medium", format: betaZodOutputFormat(EsquemaTextosIA) },
    ...(aceitaFallbackPadrao(modelo) ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
    system: SISTEMA_TEXTOS_DOCUMENTO,
    messages: [{ role: "user", content: pedido }],
  });
  const tokens = { modelo: r.model, tokensEntrada: r.usage.input_tokens + (r.usage.cache_read_input_tokens ?? 0), tokensSaida: r.usage.output_tokens };
  if (r.stop_reason === "refusal") throw Object.assign(new ErroIA("A IA recusou o pedido."), tokens);
  if (r.stop_reason === "max_tokens") throw Object.assign(new ErroIA("A resposta da IA ficou incompleta."), tokens);
  return { resposta: r.parsed_output, ...tokens };
};

const MSG_FALHA = "Não consegui sugerir os textos agora. Você pode escrevê-los à mão.";

export async function sugerirTextosComIA(
  ctx: ContextoTextos,
  quem: { usuarioId: string; entidadeId?: string },
  executor: ExecutorTextos = executorTextosClaude,
): Promise<{ textos: Partial<TextosIA>; descartados: string[] }> {
  if (!iaDisponivel() && executor === executorTextosClaude) throw new ErroIA("A IA não está configurada. Escreva os textos à mão.");
  await exigirCotaIA();
  const inicio = Date.now();
  const base = { tarefa: "textos-documento", promptVersao: VERSAO_TEXTOS_DOCUMENTO, entidade: "contratos.documento", entidadeId: quem.entidadeId ?? null, usuarioId: quem.usuarioId };
  try {
    const r = await executor(`<dados>\n${JSON.stringify(ctx, null, 2)}\n</dados>\n\nEscreva os três textos para o documento "${ctx.documento}".`);
    const v = EsquemaTextosIA.safeParse(r.resposta);
    await registrarExecucao({ ...base, modelo: r.modelo, tokensEntrada: r.tokensEntrada, tokensSaida: r.tokensSaida, duracaoMs: Date.now() - inicio, sucesso: v.success, erro: v.success ? null : "resposta fora do formato" });
    if (!v.success) throw new ErroIA(MSG_FALHA);
    return conferirTextos(v.data, ctx);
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
