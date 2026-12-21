import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import type { PrismaClient } from "@/generated/prisma/client";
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

/**
 * Tipos de documento do sistema e um modelo padrão (geral) para cada um.
 * Roda no seed de demonstração e nos dados iniciais de produção. Não mexe em modelos que já existem.
 */
export async function seedModelosPadrao(db: PrismaClient) {
  const pasta = join(process.cwd(), "src/modules/contratos/fiscalizacao/documentos/padrao");
  for (const t of TIPOS_SISTEMA) {
    const tipo = await db.tipoDocumento.upsert({ where: { codigo: t.codigo }, create: { ...t, sistema: true }, update: {} });
    if (await db.modeloDocumento.count({ where: { tipoDocumentoId: tipo.id } })) continue;
    const arquivo = PADRAO[t.codigo];
    const dados = await readFile(join(pasta, arquivo));
    const modelo = await db.modeloDocumento.create({ data: { tipoDocumentoId: tipo.id, nome: `${t.nome} (padrão)`, escopo: "GERAL" } });
    const chave = `contratos/documentos/modelos/${randomUUID()}.docx`;
    await armazenamento().gravar(chave, dados, MIME_DOCX);
    const anexo = await db.anexo.create({ data: { chave, nomeOriginal: arquivo, mime: MIME_DOCX, tamanho: dados.length, entidade: "contratos.modelo", entidadeId: modelo.id } });
    await db.modeloVersao.create({
      data: { modeloId: modelo.id, numero: 1, arquivoId: anexo.id, marcadores: marcadoresDoDocx(dados), observacao: "Modelo padrão do sistema." },
    });
  }
}
