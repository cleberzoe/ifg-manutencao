import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import type { PrismaClient } from "@/generated/prisma/client";
import type { TipoContrato } from "@/generated/prisma/enums";
import { itensVerificacaoPadrao } from "./lista-padrao";
import { armazenamento } from "@/core/arquivos/armazenamento";
import { TIPOS_SISTEMA, type CodigoTipoSistema } from "./servico";
import { marcadoresDoDocx } from "./docx";

const PADRAO: Record<CodigoTipoSistema, string> = {
  LISTA_VERIFICACAO: "lista-verificacao.docx",
  TRP: "termo-recebimento-provisorio.docx",
  TRD: "termo-recebimento-definitivo.docx",
  RELATORIO: "relatorio-fiscalizacao.docx",
};

const MIME_DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

async function criarModelo(
  db: PrismaClient,
  tipoDocumentoId: string,
  nome: string,
  arquivo: string,
  extra: { escopo?: "GERAL" | "TIPO_CONTRATO"; tipoContrato?: TipoContrato } = {},
) {
  const dados = await readFile(join(process.cwd(), "src/modules/contratos/fiscalizacao/documentos/padrao", arquivo));
  const modelo = await db.modeloDocumento.create({ data: { tipoDocumentoId, nome, escopo: extra.escopo ?? "GERAL", tipoContrato: extra.tipoContrato ?? null } });
  const chave = `contratos/documentos/modelos/${randomUUID()}.docx`;
  await armazenamento().gravar(chave, dados, MIME_DOCX);
  const anexo = await db.anexo.create({ data: { chave, nomeOriginal: arquivo, mime: MIME_DOCX, tamanho: dados.length, entidade: "contratos.modelo", entidadeId: modelo.id } });
  await db.modeloVersao.create({ data: { modeloId: modelo.id, numero: 1, arquivoId: anexo.id, marcadores: marcadoresDoDocx(dados), observacao: "Modelo padrão do sistema." } });
  return modelo;
}

/** Variações da Lista de Verificação por tipo de contrato (itens baseados nos modelos da AGU). */
const VARIACOES_LISTA: { nome: string; tipo: TipoContrato }[] = [
  { nome: "Lista de Verificação – dedicação exclusiva de mão de obra (padrão)", tipo: "SERVICO_DEDICACAO_EXCLUSIVA" },
  { nome: "Lista de Verificação – fornecimento de bens (padrão)", tipo: "FORNECIMENTO" },
  { nome: "Lista de Verificação – fornecimento contínuo (padrão)", tipo: "FORNECIMENTO_CONTINUO" },
];

async function preencherItens(db: PrismaClient, modeloId: string, tipo: TipoContrato) {
  if (await db.itemVerificacaoModelo.count({ where: { modeloId } })) return;
  await db.itemVerificacaoModelo.createMany({ data: itensVerificacaoPadrao(tipo).map((i, n) => ({ modeloId, ordem: n + 1, ...i })) });
}

/**
 * Tipos de documento do sistema, um modelo padrão (geral) para cada um e as variações da Lista de
 * Verificação com os itens. Roda no seed de demonstração e nos dados iniciais de produção.
 * Não mexe em modelos que já existem.
 */
export async function seedModelosPadrao(db: PrismaClient) {
  for (const t of TIPOS_SISTEMA) {
    const tipo = await db.tipoDocumento.upsert({ where: { codigo: t.codigo }, create: { ...t, sistema: true }, update: {} });
    if (!(await db.modeloDocumento.count({ where: { tipoDocumentoId: tipo.id } }))) await criarModelo(db, tipo.id, `${t.nome} (padrão)`, PADRAO[t.codigo]);
    if (t.codigo !== "LISTA_VERIFICACAO") continue;
    const geral = await db.modeloDocumento.findFirst({ where: { tipoDocumentoId: tipo.id, escopo: "GERAL" }, orderBy: { createdAt: "asc" } });
    if (geral) await preencherItens(db, geral.id, "SERVICO_CONTINUO");
    for (const v of VARIACOES_LISTA) {
      const existe = await db.modeloDocumento.findFirst({ where: { tipoDocumentoId: tipo.id, escopo: "TIPO_CONTRATO", tipoContrato: v.tipo } });
      const m = existe ?? (await criarModelo(db, tipo.id, v.nome, PADRAO.LISTA_VERIFICACAO, { escopo: "TIPO_CONTRATO", tipoContrato: v.tipo }));
      await preencherItens(db, m.id, v.tipo);
    }
  }
}
