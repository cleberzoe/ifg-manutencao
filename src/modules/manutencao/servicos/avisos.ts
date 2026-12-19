import { randomBytes } from "node:crypto";
import { z } from "zod";
import { db } from "@/core/db";
import { auditar } from "@/core/auditoria";
import { proximoProtocolo } from "@/core/protocolo";
import { publicar } from "@/core/tempo-real";
import { salvarImagem } from "@/core/arquivos/imagens";
import { ErroValidacao } from "@/core/erros";
import type { OrigemChamado } from "@/generated/prisma/enums";
import { calcularPrazo, horasDePrazo, podeAvaliar, podeReabrir, prioridadeInicial, STATUS_ABERTOS } from "../regras";
import { notificarEquipe } from "./notificacoes";

export const PREFIXO_PROTOCOLO = "MAN";
export const MAX_FOTOS = 3;
const textoOpc = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use no máximo ${max} caracteres.`)
    .optional()
    .transform((v) => v || null);

export const schemaAviso = z
  .object({
    localId: z
      .string()
      .optional()
      .transform((v) => v || null),
    localTexto: textoOpc(150),
    categoriaId: z.string({ message: "Escolha o tipo do problema." }).min(1, "Escolha o tipo do problema."),
    descricao: textoOpc(1000),
    urgente: z.boolean().default(false),
    nome: textoOpc(120),
    contato: textoOpc(120),
    origem: z.enum(["QRCODE", "LINK"]).default("LINK"),
  })
  .refine((d) => d.localId || d.localTexto, { path: ["localId"], message: "Diga onde está o problema." });

export type EntradaAviso = z.infer<typeof schemaAviso>;

/** Cria um chamado a partir de um aviso (público ou de servidor logado). */
export async function criarAviso(
  d: EntradaAviso & { fotos: File[]; ipHash: string | null; solicitanteId?: string | null; origem: OrigemChamado; idEnvio?: string | null },
) {
  if (d.idEnvio) {
    const ja = await db.chamado.findUnique({ where: { idEnvio: d.idEnvio } });
    if (ja) return { protocolo: ja.protocolo, chave: ja.chaveAcompanhamento };
  }
  if (!d.descricao && d.fotos.length === 0) {
    throw new ErroValidacao({ descricao: "Conte em poucas palavras o que aconteceu ou envie uma foto." });
  }
  if (d.fotos.length > MAX_FOTOS) throw new ErroValidacao({ fotos: `Envie no máximo ${MAX_FOTOS} fotos.` });
  const categoria = await db.categoria.findFirst({ where: { id: d.categoriaId, ativo: true } });
  if (!categoria) throw new ErroValidacao({ categoriaId: "Escolha o tipo do problema." });
  const local = d.localId ? await db.local.findFirst({ where: { id: d.localId, ativo: true } }) : null;
  if (d.localId && !local) throw new ErroValidacao({ localId: "Este local não está mais disponível. Escolha outro." });

  const prioridade = prioridadeInicial(d.urgente);
  const prazos = await db.prazoAtendimento.findMany();
  const agora = new Date();
  const chave = randomBytes(18).toString("base64url");

  const chamado = await db.$transaction(async (tx) => {
    const protocolo = await proximoProtocolo(PREFIXO_PROTOCOLO, agora, tx);
    const c = await tx.chamado.create({
      data: {
        protocolo,
        localId: local?.id ?? null,
        localTexto: local ? null : d.localTexto,
        categoriaId: categoria.id,
        descricao: d.descricao,
        urgente: d.urgente,
        prioridade,
        prazoEm: calcularPrazo(agora, horasDePrazo(categoria.id, prioridade, prazos)),
        origem: d.origem,
        solicitanteNome: d.nome,
        solicitanteContato: d.contato,
        solicitanteId: d.solicitanteId ?? null,
        chaveAcompanhamento: chave,
        ipHash: d.ipHash,
        idEnvio: d.idEnvio ?? null,
        createdById: d.solicitanteId ?? null,
      },
    });
    await tx.chamadoEvento.create({
      data: { chamadoId: c.id, tipo: "CRIADO", publico: true, texto: "Aviso recebido.", statusPara: "RECEBIDO", usuarioId: d.solicitanteId ?? null },
    });
    await auditar({ usuarioId: d.solicitanteId, acao: "criar", entidade: "manutencao.chamado", entidadeId: c.id, dados: { protocolo, origem: d.origem } }, tx);
    return c;
  });

  for (const foto of d.fotos) {
    const anexo = await salvarImagem({ arquivo: foto, entidade: "manutencao.chamado", entidadeId: chamado.id, rotulo: "aviso", usuarioId: d.solicitanteId });
    await db.chamadoEvento.create({ data: { chamadoId: chamado.id, tipo: "FOTO", dados: { anexoId: anexo.id, rotulo: "aviso" } } });
  }

  await publicar({ modulo: "manutencao", tipo: "chamado.criado", id: chamado.id, version: chamado.version, resumo: `${chamado.protocolo} – ${categoria.nome}` });
  await notificarEquipe({
    titulo: `${d.urgente ? "URGENTE: " : ""}Novo aviso ${chamado.protocolo}`,
    corpo: `${categoria.nome} em ${local?.nome ?? d.localTexto}`,
    link: `/painel/manutencao/chamados/${chamado.id}`,
    urgente: d.urgente,
  });
  return { protocolo: chamado.protocolo, chave };
}

/** Avisos abertos parecidos (mesmo local e categoria, últimos 30 dias). Sem dados pessoais. */
export async function avisosParecidos(localId: string, categoriaId: string) {
  return db.chamado.findMany({
    where: { localId, categoriaId, status: { in: STATUS_ABERTOS }, createdAt: { gte: new Date(Date.now() - 30 * 86_400_000) } },
    select: { id: true, protocolo: true, descricao: true, createdAt: true, reforcos: true, status: true },
    orderBy: { createdAt: "desc" },
    take: 3,
  });
}

/** Conta um reforço ("o problema continua") em vez de abrir aviso duplicado. */
export async function reforcarAviso(chamadoId: string, ipHash: string | null) {
  const c = await db.chamado.findFirst({ where: { id: chamadoId, status: { in: STATUS_ABERTOS } } });
  if (!c) throw new ErroValidacao({ reforco: "Este aviso já foi encerrado. Envie um aviso novo." });
  // Um reforço por IP por chamado
  if (ipHash) {
    const ja = await db.chamadoEvento.findFirst({ where: { chamadoId, tipo: "REFORCO", dados: { path: ["ipHash"], equals: ipHash } } });
    if (ja) return { protocolo: c.protocolo, repetido: true };
  }
  const atualizado = await db.chamado.update({ where: { id: chamadoId }, data: { reforcos: { increment: 1 } } });
  await db.chamadoEvento.create({
    data: { chamadoId, tipo: "REFORCO", publico: true, texto: "Mais uma pessoa confirmou que o problema continua.", dados: { ipHash } },
  });
  await publicar({ modulo: "manutencao", tipo: "chamado.atualizado", id: chamadoId, version: atualizado.version, resumo: `${c.protocolo} recebeu um reforço` });
  return { protocolo: c.protocolo, repetido: false };
}

/** Dados públicos de acompanhamento: só status, datas e comentários públicos. */
export async function acompanhamentoPublico(protocolo: string, chave?: string | null) {
  const c = await db.chamado.findUnique({
    where: { protocolo: protocolo.trim().toUpperCase() },
    include: {
      local: { select: { nome: true, codigo: true } },
      categoria: { select: { nome: true, icone: true } },
      eventos: { where: { publico: true }, orderBy: { createdAt: "asc" }, select: { id: true, tipo: true, texto: true, statusPara: true, createdAt: true } },
      avaliacao: { select: { nota: true } },
      duplicadoDe: { select: { protocolo: true } },
    },
  });
  if (!c) return null;
  const dono = !!chave && chave === c.chaveAcompanhamento;
  return {
    protocolo: c.protocolo,
    status: c.status,
    categoria: c.categoria,
    local: c.local?.nome ?? c.localTexto ?? "Local não informado",
    criadoEm: c.createdAt,
    atualizadoEm: c.updatedAt,
    agendadoPara: c.agendadoPara,
    concluidoEm: c.concluidoEm,
    reforcos: c.reforcos,
    duplicadoDe: c.duplicadoDe?.protocolo ?? null,
    eventos: c.eventos,
    avaliacao: c.avaliacao?.nota ?? null,
    dono,
    podeAvaliar: dono && podeAvaliar({ status: c.status, avaliado: !!c.avaliacao }),
    podeReabrir: dono && podeReabrir(c),
  };
}

export async function avaliarAtendimento(protocolo: string, chave: string, nota: number, comentario: string | null) {
  const c = await db.chamado.findUnique({ where: { protocolo }, include: { avaliacao: true } });
  if (!c || c.chaveAcompanhamento !== chave) throw new ErroValidacao({ nota: "Link de avaliação inválido." });
  if (!podeAvaliar({ status: c.status, avaliado: !!c.avaliacao })) throw new ErroValidacao({ nota: "Este aviso já foi avaliado ou ainda não foi concluído." });
  if (!Number.isInteger(nota) || nota < 1 || nota > 5) throw new ErroValidacao({ nota: "Escolha de 1 a 5 estrelas." });
  await db.$transaction([
    db.avaliacaoAtendimento.create({ data: { chamadoId: c.id, nota, comentario } }),
    db.chamadoEvento.create({ data: { chamadoId: c.id, tipo: "AVALIACAO", publico: false, texto: comentario, dados: { nota } } }),
  ]);
  await publicar({ modulo: "manutencao", tipo: "chamado.atualizado", id: c.id, version: c.version, resumo: `${c.protocolo} avaliado com ${nota} estrela(s)` });
}

export async function reabrirAviso(protocolo: string, chave: string, motivo: string) {
  const c = await db.chamado.findUnique({ where: { protocolo } });
  if (!c || c.chaveAcompanhamento !== chave) throw new ErroValidacao({ motivo: "Link inválido." });
  if (!podeReabrir(c)) throw new ErroValidacao({ motivo: "O prazo de 7 dias para reabrir já passou. Envie um aviso novo." });
  if (motivo.trim().length < 5) throw new ErroValidacao({ motivo: "Conte por que o problema não foi resolvido." });
  const atualizado = await db.chamado.update({
    where: { id: c.id },
    data: { status: "EM_TRIAGEM", concluidoEm: null, version: { increment: 1 } },
  });
  await db.chamadoEvento.create({
    data: { chamadoId: c.id, tipo: "REABERTO", publico: true, texto: `Reaberto por quem avisou: ${motivo.trim()}`, statusDe: "CONCLUIDO", statusPara: "EM_TRIAGEM" },
  });
  await publicar({ modulo: "manutencao", tipo: "chamado.atualizado", id: c.id, version: atualizado.version, resumo: `${c.protocolo} foi reaberto` });
  await notificarEquipe({ titulo: `Aviso ${c.protocolo} reaberto`, corpo: motivo.trim().slice(0, 120), link: `/painel/manutencao/chamados/${c.id}` });
}
