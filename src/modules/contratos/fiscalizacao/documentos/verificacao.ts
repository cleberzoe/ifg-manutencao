import { z } from "zod";
import { db } from "@/core/db";
import { auditar } from "@/core/auditoria";
import { ErroValidacao } from "@/core/erros";
import { armazenamento } from "@/core/arquivos/armazenamento";
import { formatarCnpj } from "@/core/cnpj";
import { ResultadoVerificacao } from "@/generated/prisma/enums";
import { formatarDia, hoje } from "../../datas";
import { ORDEM_STATUS, mesPorExtenso } from "../rotulos";
import type { AcessoContrato } from "../acesso";
import { PREFIXO_VERIFICACAO, prepararParaIA, receberArquivo, type ArquivoRecebido } from "../servico";
import { ErroIA } from "../ia/cliente";
import { conferirDocumentoComIA, type Achado } from "../ia/verificacao";
import { itensVerificacaoPadrao } from "./lista-padrao";
import { modeloVigente } from "./servico";

export const ENTIDADE_VERIFICACAO = "contratos.verificacao";

export const ROTULO_RESULTADO: Record<ResultadoVerificacao, string> = {
  CONFORME: "Conforme",
  NAO_CONFORME: "Não conforme",
  NAO_SE_APLICA: "Não se aplica",
};

/** A lista do mês fica aberta até o recebimento provisório. */
async function exigirListaAberta(fiscalizacaoId: string) {
  const f = await db.fiscalizacao.findUniqueOrThrow({ where: { id: fiscalizacaoId }, select: { status: true } });
  if (ORDEM_STATUS.indexOf(f.status) >= ORDEM_STATUS.indexOf("PROVISORIO_ASSINADO"))
    throw new ErroValidacao({ lista: "O recebimento provisório já foi registrado. Volte a etapa da fiscalização para mudar a Lista de Verificação." });
}

/** Itens do modelo de Lista que vale para o contrato; sem itens no modelo, a lista padrão do tipo. */
export async function itensDaLista(contrato: { id: string; tipo: Parameters<typeof itensVerificacaoPadrao>[0] }) {
  const modelo = await modeloVigente("LISTA_VERIFICACAO", contrato);
  const itens = modelo ? await db.itemVerificacaoModelo.findMany({ where: { modeloId: modelo.id }, orderBy: { ordem: "asc" } }) : [];
  if (itens.length) return itens.map((i) => ({ itemId: i.id as string | null, pergunta: i.pergunta, documento: i.documento, obrigatorio: i.obrigatorio }));
  return itensVerificacaoPadrao(contrato.tipo).map((i) => ({ itemId: null as string | null, ...i }));
}

/** Copia os itens para o mês (uma vez). Se o modelo mudar depois, a lista do mês não muda. */
export async function iniciarLista(fiscalizacaoId: string, usuarioId: string) {
  const ja = await db.respostaVerificacao.count({ where: { fiscalizacaoId } });
  if (ja) return;
  const f = await db.fiscalizacao.findUniqueOrThrow({ where: { id: fiscalizacaoId }, select: { contrato: { select: { id: true, tipo: true } } } });
  const itens = await itensDaLista(f.contrato);
  await db.respostaVerificacao.createMany({ data: itens.map((i, n) => ({ fiscalizacaoId, ordem: n + 1, ...i, createdById: usuarioId })) });
}

export async function anexarDocumento(fiscalizacaoId: string, r: ArquivoRecebido, usuarioId: string) {
  await exigirListaAberta(fiscalizacaoId);
  const a = await receberArquivo(r, ENTIDADE_VERIFICACAO, fiscalizacaoId, usuarioId, PREFIXO_VERIFICACAO);
  await auditar({ usuarioId, acao: "anexar", entidade: ENTIDADE_VERIFICACAO, entidadeId: fiscalizacaoId, dados: { anexo: a.id } });
  return a;
}

export async function removerDocumento(anexoId: string, usuarioId: string) {
  const a = await db.anexo.findUniqueOrThrow({ where: { id: anexoId } });
  if (a.entidade !== ENTIDADE_VERIFICACAO || !a.entidadeId) throw new ErroValidacao({ lista: "Documento inválido." });
  await exigirListaAberta(a.entidadeId);
  await db.respostaVerificacao.updateMany({ where: { fonteAnexoId: a.id }, data: { sugestao: null, sugestaoObservacao: null, fonteAnexoId: null, fontePagina: null, fonteTrecho: null } });
  await db.anexo.update({ where: { id: a.id }, data: { entidade: `${ENTIDADE_VERIFICACAO}.removido` } });
  await auditar({ usuarioId, acao: "remover", entidade: ENTIDADE_VERIFICACAO, entidadeId: a.entidadeId, dados: { anexo: a.id } });
  return a.entidadeId;
}

/**
 * Junta o que a IA achou num documento com as sugestões já existentes: "Não conforme" prevalece
 * (um problema num documento não some porque outro documento está certo). Nunca mexe na resposta do fiscal.
 */
export function juntarSugestoes(
  atuais: { ordem: number; sugestao: ResultadoVerificacao | null }[],
  achados: Achado[],
): Map<number, Achado> {
  const r = new Map<number, Achado>();
  for (const a of achados) {
    const atual = atuais.find((x) => x.ordem === a.item);
    if (!atual) continue;
    if (atual.sugestao === "NAO_CONFORME" && a.resultado !== "NAO_CONFORME") continue;
    r.set(a.item, a);
  }
  return r;
}

/** A IA lê um documento anexado e sugere resultado, com página e trecho de origem. */
export async function conferirComIA(anexoId: string, acesso: AcessoContrato) {
  const a = await db.anexo.findUniqueOrThrow({ where: { id: anexoId } });
  if (a.entidade !== ENTIDADE_VERIFICACAO || !a.entidadeId) throw new ErroValidacao({ lista: "Documento inválido." });
  const fiscalizacaoId = a.entidadeId;
  await exigirListaAberta(fiscalizacaoId);
  await iniciarLista(fiscalizacaoId, acesso.usuario.id);
  const f = await db.fiscalizacao.findUniqueOrThrow({
    where: { id: fiscalizacaoId },
    include: { contrato: { include: { fornecedor: true } }, verificacoes: { orderBy: { ordem: "asc" } } },
  });
  const bruto = await armazenamento().ler(a.chave);
  if (!bruto) throw new ErroIA("Não consegui abrir o documento.");
  const achados = await conferirDocumentoComIA(
    await prepararParaIA(bruto, a.mime),
    {
      contrato: f.contrato.numero,
      empresa: f.contrato.fornecedor?.razaoSocial ?? "",
      cnpj: f.contrato.fornecedor ? formatarCnpj(f.contrato.fornecedor.cnpj) : "",
      mes: mesPorExtenso(f.competencia),
      dataReferencia: formatarDia(hoje()),
      itens: f.verificacoes.map((v) => ({ numero: v.ordem, pergunta: v.pergunta, documento: v.documento })),
    },
    { usuarioId: acesso.usuario.id, entidadeId: fiscalizacaoId },
  );
  const novas = juntarSugestoes(f.verificacoes, achados);
  await db.$transaction(
    [...novas.values()].map((x) =>
      db.respostaVerificacao.updateMany({
        where: { fiscalizacaoId, ordem: x.item },
        data: { sugestao: x.resultado, sugestaoObservacao: x.observacao, fonteAnexoId: a.id, fontePagina: x.pagina, fonteTrecho: x.trecho },
      }),
    ),
  );
  return { itens: novas.size };
}

const Resposta = z.object({
  id: z.string().min(1),
  resposta: z
    .string()
    .optional()
    .transform((v) => (v ? (v as ResultadoVerificacao) : null))
    .refine((v) => !v || Object.values(ResultadoVerificacao).includes(v), "Resposta inválida."),
  observacao: z
    .string()
    .optional()
    .transform((v) => v?.trim().slice(0, 1000) || null),
});

export const schemaRespostas = z.object({ fiscalizacaoId: z.string().min(1), respostas: z.array(Resposta) });

/** Resposta final do fiscal. "Não conforme" pede observação. */
export async function salvarRespostas(d: z.infer<typeof schemaRespostas>, usuarioId: string) {
  await exigirListaAberta(d.fiscalizacaoId);
  const erros: Record<string, string> = {};
  for (const r of d.respostas) if (r.resposta === "NAO_CONFORME" && !r.observacao) erros[`obs-${r.id}`] = "Explique o que não está conforme.";
  if (Object.keys(erros).length) throw new ErroValidacao(erros);
  const atuais = await db.respostaVerificacao.findMany({ where: { fiscalizacaoId: d.fiscalizacaoId } });
  const agora = new Date();
  await db.$transaction(
    d.respostas
      .filter((r) => atuais.some((a) => a.id === r.id))
      .map((r) => {
        const a = atuais.find((x) => x.id === r.id)!;
        const mudou = a.resposta !== r.resposta || a.observacao !== r.observacao;
        return db.respostaVerificacao.update({
          where: { id: r.id },
          data: { resposta: r.resposta, observacao: r.observacao, ...(mudou ? { respondidoPorId: usuarioId, respondidoEm: agora } : {}) },
        });
      }),
  );
  await db.fiscalizacaoEvento.create({ data: { fiscalizacaoId: d.fiscalizacaoId, tipo: "verificacao", descricao: "Lista de Verificação respondida.", usuarioId } });
  await auditar({ usuarioId, acao: "responder", entidade: ENTIDADE_VERIFICACAO, entidadeId: d.fiscalizacaoId, dados: { itens: d.respostas.length } });
}

/** Itens obrigatórios ainda sem a resposta do fiscal (usado nas conferências da Lista). */
export async function pendentesDaLista(fiscalizacaoId: string) {
  const r = await db.respostaVerificacao.findMany({ where: { fiscalizacaoId }, select: { obrigatorio: true, resposta: true } });
  return { iniciada: r.length > 0, pendentes: r.filter((x) => x.obrigatorio && !x.resposta).length };
}
