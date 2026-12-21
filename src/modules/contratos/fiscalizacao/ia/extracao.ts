import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { soDigitos } from "@/core/cnpj";
import { lerDia } from "../../datas";
import { centavosDeTexto } from "../calculos";
import type { NotaExtraida } from "../parsers/xml";
import { PEDIDO_EXTRACAO_NOTA, SISTEMA_EXTRACAO_NOTA, VERSAO_EXTRACAO_NOTA } from "./prompts/extracao-nota";
import {
  ErroIA,
  MSG_IA_INDISPONIVEL,
  aceitaFallbackPadrao,
  clienteIA,
  exigirCotaIA,
  iaDisponivel,
  modeloIA,
  registrarExecucao,
} from "./cliente";

const Confianca = z.enum(["alta", "media", "baixa"]);
export type Confianca = z.infer<typeof Confianca>;

const texto = z.string().nullable();

/** O que a IA devolve. Números como texto, para nunca passar por ponto flutuante. */
export const EsquemaNotaIA = z.object({
  documentoDeCobranca: z.boolean(),
  tipoInstrumento: z.enum(["NFE", "NFSE", "FATURA", "RECIBO", "BOLETO", "OUTRO"]),
  numero: texto,
  serie: texto,
  chaveAcesso: texto.describe("44 dígitos da NF-e, se houver"),
  dataEmissao: texto.describe("AAAA-MM-DD"),
  cnpjEmitente: texto,
  cnpjTomador: texto,
  competencia: texto.describe("AAAA-MM"),
  itens: z.array(
    z.object({
      descricao: z.string(),
      unidade: texto,
      quantidade: z.string(),
      valorUnitario: z.string(),
      valorTotal: z.string(),
    }),
  ),
  valorBruto: texto,
  valorLiquido: texto,
  retencoes: z.array(z.object({ tipo: z.enum(["INSS", "IR", "CSLL", "PIS", "COFINS", "ISS"]), valor: z.string() })),
  confianca: z.object({
    numero: Confianca,
    dataEmissao: Confianca,
    cnpjEmitente: Confianca,
    cnpjTomador: Confianca,
    competencia: Confianca,
    valorBruto: Confianca,
    itens: Confianca,
    retencoes: Confianca,
  }),
});
export type RespostaNotaIA = z.infer<typeof EsquemaNotaIA>;

/** Campos lidos pela IA, já convertidos e conferidos no código. */
export interface NotaLidaIA extends Omit<NotaExtraida, "tipoInstrumento" | "numero" | "dataEmissao" | "cnpjEmitente" | "valorBruto"> {
  tipoInstrumento: RespostaNotaIA["tipoInstrumento"];
  numero: string | null;
  dataEmissao: string | null;
  cnpjEmitente: string | null;
  valorBruto: number | null;
  confianca: Record<string, Confianca>;
  /** Campos que a IA trouxe num formato inválido (e por isso ficaram vazios). */
  descartados: string[];
}

const quantidade = (s: string) => {
  const t = s.trim().replace(/\s/g, "");
  const n = t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t;
  return /^\d+(\.\d{1,4})?$/.test(n) ? n : null;
};

/** Converte e confere a resposta da IA. Nada aqui é calculado pela IA: valores inválidos viram null. */
export function converterRespostaIA(r: RespostaNotaIA): NotaLidaIA {
  const descartados: string[] = [];
  const dig = (v: string | null, tam: number, campo: string) => {
    if (!v) return null;
    const d = soDigitos(v);
    if (d.length === tam) return d;
    descartados.push(campo);
    return null;
  };
  const dinheiro = (v: string | null, campo: string) => {
    if (!v) return null;
    const c = centavosDeTexto(v);
    if (c === null) descartados.push(campo);
    return c;
  };
  const dataEmissao = r.dataEmissao && lerDia(r.dataEmissao) ? r.dataEmissao : null;
  if (r.dataEmissao && !dataEmissao) descartados.push("dataEmissao");
  const competencia = r.competencia && /^\d{4}-(0[1-9]|1[0-2])$/.test(r.competencia) ? r.competencia : null;
  if (r.competencia && !competencia) descartados.push("competencia");

  const itens: NotaLidaIA["itens"] = [];
  for (const i of r.itens) {
    const q = quantidade(i.quantidade);
    const vu = quantidade(i.valorUnitario);
    const vt = centavosDeTexto(i.valorTotal);
    if (!i.descricao.trim() || q === null || vu === null || vt === null) {
      descartados.push("itens");
      continue;
    }
    itens.push({ descricao: i.descricao.trim().slice(0, 500), unidade: i.unidade?.trim() || null, quantidade: q, valorUnitario: vu, valorTotal: vt });
  }
  const retencoes: NotaLidaIA["retencoes"] = [];
  for (const x of r.retencoes) {
    const v = centavosDeTexto(x.valor);
    if (v === null) descartados.push("retencoes");
    else if (v > 0) retencoes.push({ tipo: x.tipo, valor: v });
  }
  return {
    tipoInstrumento: r.tipoInstrumento,
    numero: r.numero?.trim() || null,
    serie: r.serie?.trim() || null,
    chave: dig(r.chaveAcesso, 44, "chave"),
    dataEmissao,
    cnpjEmitente: dig(r.cnpjEmitente, 14, "cnpjEmitente"),
    cnpjTomador: dig(r.cnpjTomador, 14, "cnpjTomador"),
    competencia,
    itens,
    valorBruto: dinheiro(r.valorBruto, "valorBruto"),
    valorLiquido: dinheiro(r.valorLiquido, "valorLiquido"),
    retencoes,
    confianca: r.confianca,
    descartados: [...new Set(descartados)],
  };
}

export interface ArquivoParaIA {
  dados: Buffer;
  mime: string;
}

/** Quem chama a IA. Nos testes é trocado por uma resposta simulada (nenhuma chamada real à API). */
export type ExecutorExtracao = (arquivo: ArquivoParaIA) => Promise<{ resposta: unknown; modelo: string; tokensEntrada: number; tokensSaida: number }>;

const MIMES_IMAGEM_IA = ["image/jpeg", "image/png", "image/webp"] as const;
type MimeImagemIA = (typeof MIMES_IMAGEM_IA)[number];

function blocoDoArquivo(a: ArquivoParaIA): Anthropic.Beta.BetaContentBlockParam {
  const data = a.dados.toString("base64");
  if (a.mime === "application/pdf") return { type: "document", source: { type: "base64", media_type: "application/pdf", data } };
  if ((MIMES_IMAGEM_IA as readonly string[]).includes(a.mime)) return { type: "image", source: { type: "base64", media_type: a.mime as MimeImagemIA, data } };
  throw new ErroIA("A IA lê só PDF e imagens (JPG, PNG ou WebP).");
}

/** Chamada real: documento + pedido, saída estruturada validada pelo SDK. */
export const executorClaude: ExecutorExtracao = async (arquivo) => {
  const modelo = modeloIA();
  const r = await clienteIA().beta.messages.parse({
    model: modelo,
    max_tokens: 16_000,
    output_config: { effort: "medium", format: betaZodOutputFormat(EsquemaNotaIA) },
    ...(aceitaFallbackPadrao(modelo) ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
    system: SISTEMA_EXTRACAO_NOTA,
    messages: [{ role: "user", content: [blocoDoArquivo(arquivo), { type: "text", text: PEDIDO_EXTRACAO_NOTA }] }],
  });
  const tokens = { modelo: r.model, tokensEntrada: r.usage.input_tokens + (r.usage.cache_read_input_tokens ?? 0), tokensSaida: r.usage.output_tokens };
  if (r.stop_reason === "refusal") throw Object.assign(new ErroIA("A IA recusou o pedido."), tokens);
  if (r.stop_reason === "max_tokens") throw Object.assign(new ErroIA("A resposta da IA ficou incompleta."), tokens);
  return { resposta: r.parsed_output, ...tokens };
};

/**
 * Lê uma nota (PDF ou imagem) com a IA. Confere a cota do mês, registra a execução
 * (sem guardar a resposta, que pode ter dados pessoais) e devolve os campos já convertidos.
 * Qualquer falha vira ErroIA com mensagem para o fiscal seguir à mão.
 */
export async function lerNotaComIA(
  arquivo: ArquivoParaIA,
  ctx: { usuarioId: string; entidadeId?: string },
  executor: ExecutorExtracao = executorClaude,
): Promise<NotaLidaIA> {
  if (!iaDisponivel() && executor === executorClaude) throw new ErroIA("A leitura por IA não está configurada. Preencha os campos à mão.");
  await exigirCotaIA();
  const inicio = Date.now();
  const base = { tarefa: "extracao-nota", promptVersao: VERSAO_EXTRACAO_NOTA, entidade: "contratos.nota", entidadeId: ctx.entidadeId ?? null, usuarioId: ctx.usuarioId };
  try {
    const r = await executor(arquivo);
    const validada = EsquemaNotaIA.safeParse(r.resposta);
    const ok = validada.success && validada.data.documentoDeCobranca;
    await registrarExecucao({
      ...base,
      modelo: r.modelo,
      tokensEntrada: r.tokensEntrada,
      tokensSaida: r.tokensSaida,
      duracaoMs: Date.now() - inicio,
      sucesso: ok,
      erro: !validada.success ? "resposta fora do formato" : ok ? null : "não é documento de cobrança",
    });
    if (!validada.success) throw new ErroIA(MSG_IA_INDISPONIVEL);
    if (!validada.data.documentoDeCobranca) throw new ErroIA("O arquivo não parece ser uma nota fiscal, fatura ou recibo. Confira o arquivo ou preencha à mão.");
    return converterRespostaIA(validada.data);
  } catch (e) {
    if (e instanceof ErroIA && "modelo" in e) {
      const t = e as ErroIA & { modelo: string; tokensEntrada: number; tokensSaida: number };
      await registrarExecucao({ ...base, modelo: t.modelo, tokensEntrada: t.tokensEntrada, tokensSaida: t.tokensSaida, duracaoMs: Date.now() - inicio, sucesso: false, erro: e.message });
      throw new ErroIA(MSG_IA_INDISPONIVEL);
    }
    if (e instanceof ErroIA) throw e;
    const erro = e instanceof Anthropic.APIError ? `API ${e.status ?? "sem status"}` : e instanceof Error ? e.name : "erro";
    await registrarExecucao({ ...base, modelo: modeloIA(), tokensEntrada: 0, tokensSaida: 0, duracaoMs: Date.now() - inicio, sucesso: false, erro });
    throw new ErroIA(MSG_IA_INDISPONIVEL);
  }
}
