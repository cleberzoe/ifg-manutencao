import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { SISTEMA_VERIFICACAO, VERSAO_VERIFICACAO } from "./prompts/verificacao-documentos";
import { ErroIA, aceitaFallbackPadrao, clienteIA, exigirCotaIA, iaDisponivel, modeloIA, registrarExecucao } from "./cliente";
import type { ArquivoParaIA } from "./extracao";

const Resultado = z.enum(["CONFORME", "NAO_CONFORME", "NAO_SE_APLICA"]);

export const EsquemaVerificacaoIA = z.object({
  achados: z.array(z.object({ item: z.number().int(), resultado: Resultado, observacao: z.string(), pagina: z.number().int(), trecho: z.string() })),
});

export interface Achado {
  item: number;
  resultado: z.infer<typeof Resultado>;
  observacao: string;
  pagina: number;
  trecho: string;
}

export interface ContextoVerificacao {
  contrato: string;
  empresa: string;
  cnpj: string;
  mes: string;
  dataReferencia: string;
  itens: { numero: number; pergunta: string; documento: string | null }[];
}

/** CPF (com ou sem pontuação) vira ***.***.***-** antes de guardar ou mostrar. */
export const mascararCpf = (s: string) => s.replace(/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, "***.***.***-**");

/**
 * Confere a resposta: item existente, página válida e trecho com conteúdo.
 * Sem fonte, o item fica "a verificar pelo fiscal".
 */
export function filtrarAchados(achados: Achado[], ctx: ContextoVerificacao): Achado[] {
  const numeros = new Set(ctx.itens.map((i) => i.numero));
  const vistos = new Set<number>();
  return achados
    .filter((a) => numeros.has(a.item) && a.pagina >= 1 && a.pagina <= 2000 && a.trecho.trim().length >= 3)
    .filter((a) => (vistos.has(a.item) ? false : (vistos.add(a.item), true)))
    .map((a) => ({ ...a, observacao: mascararCpf(a.observacao.trim()).slice(0, 400), trecho: mascararCpf(a.trecho.trim()).slice(0, 300) }));
}

export type ExecutorVerificacao = (arquivo: ArquivoParaIA, pedido: string) => Promise<{ resposta: unknown; modelo: string; tokensEntrada: number; tokensSaida: number }>;

export const executorVerificacaoClaude: ExecutorVerificacao = async (arquivo, pedido) => {
  const modelo = modeloIA();
  const data = arquivo.dados.toString("base64");
  const bloco: Anthropic.Beta.BetaContentBlockParam =
    arquivo.mime === "application/pdf"
      ? { type: "document", source: { type: "base64", media_type: "application/pdf", data } }
      : { type: "image", source: { type: "base64", media_type: arquivo.mime as "image/jpeg" | "image/png" | "image/webp", data } };
  const r = await clienteIA().beta.messages.parse({
    model: modelo,
    max_tokens: 8_000,
    output_config: { effort: "medium", format: betaZodOutputFormat(EsquemaVerificacaoIA) },
    ...(aceitaFallbackPadrao(modelo) ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
    system: SISTEMA_VERIFICACAO,
    messages: [{ role: "user", content: [bloco, { type: "text", text: pedido }] }],
  });
  const tokens = { modelo: r.model, tokensEntrada: r.usage.input_tokens + (r.usage.cache_read_input_tokens ?? 0), tokensSaida: r.usage.output_tokens };
  if (r.stop_reason === "refusal") throw Object.assign(new ErroIA("A IA recusou o pedido."), tokens);
  if (r.stop_reason === "max_tokens") throw Object.assign(new ErroIA("A resposta da IA ficou incompleta."), tokens);
  return { resposta: r.parsed_output, ...tokens };
};

export function montarPedidoVerificacao(ctx: ContextoVerificacao) {
  const itens = ctx.itens.map((i) => `${i.numero}. ${i.pergunta}${i.documento ? ` (documento esperado: ${i.documento})` : ""}`).join("\n");
  return `Contrato ${ctx.contrato}. Contratada: ${ctx.empresa}, CNPJ ${ctx.cnpj}. Mês de referência: ${ctx.mes}. Data de referência para validade: ${ctx.dataReferencia}.\n\nItens a verificar:\n${itens}\n\nDiga quais itens este documento permite avaliar.`;
}

const MSG_FALHA = "Não consegui conferir este documento agora. Responda os itens à mão.";

export async function conferirDocumentoComIA(
  arquivo: ArquivoParaIA,
  ctx: ContextoVerificacao,
  quem: { usuarioId: string; entidadeId?: string },
  executor: ExecutorVerificacao = executorVerificacaoClaude,
): Promise<Achado[]> {
  if (!iaDisponivel() && executor === executorVerificacaoClaude) throw new ErroIA("A IA não está configurada. Responda os itens à mão.");
  if (!["application/pdf", "image/jpeg", "image/png", "image/webp"].includes(arquivo.mime)) throw new ErroIA("A IA confere só PDF e imagens.");
  await exigirCotaIA();
  const inicio = Date.now();
  const base = { tarefa: "verificacao-documentos", promptVersao: VERSAO_VERIFICACAO, entidade: "contratos.verificacao", entidadeId: quem.entidadeId ?? null, usuarioId: quem.usuarioId };
  try {
    const r = await executor(arquivo, montarPedidoVerificacao(ctx));
    const v = EsquemaVerificacaoIA.safeParse(r.resposta);
    await registrarExecucao({ ...base, modelo: r.modelo, tokensEntrada: r.tokensEntrada, tokensSaida: r.tokensSaida, duracaoMs: Date.now() - inicio, sucesso: v.success, erro: v.success ? null : "resposta fora do formato" });
    if (!v.success) throw new ErroIA(MSG_FALHA);
    return filtrarAchados(v.data.achados, ctx);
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
