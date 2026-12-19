import sharp from "sharp";
import { randomUUID } from "node:crypto";
import { db } from "@/core/db";
import { armazenamento } from "./armazenamento";

export const MIMES_IMAGEM = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];
export const TAMANHO_MAX_IMAGEM = 10 * 1024 * 1024;

/**
 * Processa uma foto: corrige a rotação, reduz para no máximo 1600 px e
 * converte para JPEG. O sharp descarta todos os metadados (EXIF, inclusive
 * a localização GPS) por padrão.
 */
export async function processarImagem(entrada: Buffer) {
  const img = sharp(entrada, { failOn: "error" }).rotate().resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true });
  const { data, info } = await img.jpeg({ quality: 80, mozjpeg: true }).toBuffer({ resolveWithObject: true });
  return { dados: data, largura: info.width, altura: info.height, mime: "image/jpeg" };
}

export async function salvarImagem(opts: {
  arquivo: File;
  entidade: string;
  entidadeId: string;
  publico?: boolean;
  rotulo?: string;
  usuarioId?: string | null;
}) {
  if (opts.arquivo.size > TAMANHO_MAX_IMAGEM) throw new Error("Foto maior que 10 MB.");
  const bruto = Buffer.from(await opts.arquivo.arrayBuffer());
  const img = await processarImagem(bruto);
  const chave = `${opts.entidade.replace(/\./g, "/")}/${opts.entidadeId}/${randomUUID()}.jpg`;
  await armazenamento().gravar(chave, img.dados, img.mime);
  return db.anexo.create({
    data: {
      chave,
      nomeOriginal: opts.arquivo.name?.slice(0, 200) || null,
      mime: img.mime,
      tamanho: img.dados.length,
      largura: img.largura,
      altura: img.altura,
      entidade: opts.entidade,
      entidadeId: opts.entidadeId,
      publico: opts.publico ?? false,
      rotulo: opts.rotulo ?? null,
      createdById: opts.usuarioId ?? null,
    },
  });
}
