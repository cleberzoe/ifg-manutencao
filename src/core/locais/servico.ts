import { z } from "zod";
import { db } from "@/core/db";
import { auditar } from "@/core/auditoria";
import { ErroValidacao } from "@/core/erros";
import type { Local } from "@/generated/prisma/client";
import { TipoLocal } from "@/generated/prisma/enums";

export const ROTULO_TIPO: Record<TipoLocal, string> = {
  BLOCO: "Bloco",
  PAVIMENTO: "Pavimento",
  AMBIENTE: "Ambiente",
  AREA_EXTERNA: "Área externa",
};

/** Que tipo de local pode ficar dentro de qual. */
const PAIS_PERMITIDOS: Record<TipoLocal, (TipoLocal | null)[]> = {
  BLOCO: [null],
  PAVIMENTO: ["BLOCO"],
  AMBIENTE: ["PAVIMENTO", "BLOCO", "AREA_EXTERNA"],
  AREA_EXTERNA: [null, "BLOCO"],
};

export function paiPermitido(tipo: TipoLocal, tipoPai: TipoLocal | null): boolean {
  return PAIS_PERMITIDOS[tipo].includes(tipoPai);
}

/** Normaliza o código curto: maiúsculas, sem acento, só letras, números e hífen. */
export function normalizarCodigo(v: string): string {
  return v
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export const schemaLocal = z.object({
  id: z.string().optional(),
  nome: z.string().trim().min(2, "Informe o nome do local."),
  codigo: z
    .string()
    .transform(normalizarCodigo)
    .pipe(z.string().min(1, "Informe um código curto, como B-T-LAB2.").max(20, "Use no máximo 20 caracteres.")),
  tipo: z.enum(TipoLocal, { message: "Escolha o tipo do local." }),
  paiId: z
    .string()
    .optional()
    .transform((v) => v || null),
  descricao: z
    .string()
    .optional()
    .transform((v) => v?.trim() || null),
  responsavelId: z
    .string()
    .optional()
    .transform((v) => v || null),
  ordem: z.coerce.number().int().default(0),
  ativo: z
    .string()
    .optional()
    .transform((v) => v !== "nao"),
});

export type EntradaLocal = z.infer<typeof schemaLocal>;

export interface NoLocal extends Local {
  filhos: NoLocal[];
  caminho: string; // "Bloco B › Térreo › Lab 2"
}

/** Monta a árvore de locais a partir da lista plana. */
export function montarArvore(locais: Local[]): NoLocal[] {
  const nos = new Map<string, NoLocal>(locais.map((l) => [l.id, { ...l, filhos: [], caminho: l.nome }]));
  const raizes: NoLocal[] = [];
  for (const no of nos.values()) {
    const pai = no.paiId ? nos.get(no.paiId) : undefined;
    if (pai) pai.filhos.push(no);
    else raizes.push(no);
  }
  const ordenar = (lista: NoLocal[], prefixo: string) => {
    lista.sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome, "pt-BR"));
    for (const n of lista) {
      n.caminho = prefixo ? `${prefixo} › ${n.nome}` : n.nome;
      ordenar(n.filhos, n.caminho);
    }
  };
  ordenar(raizes, "");
  return raizes;
}

export function achatarArvore(arvore: NoLocal[], nivel = 0): (NoLocal & { nivel: number })[] {
  return arvore.flatMap((n) => [{ ...n, nivel }, ...achatarArvore(n.filhos, nivel + 1)]);
}

export async function arvoreDeLocais(apenasAtivos = false) {
  const locais = await db.local.findMany({ where: apenasAtivos ? { ativo: true } : undefined });
  return montarArvore(locais);
}


export async function salvarLocal(d: EntradaLocal, usuarioId: string): Promise<Local> {
  const pai = d.paiId ? await db.local.findUnique({ where: { id: d.paiId } }) : null;
  if (d.paiId && !pai) throw new ErroValidacao({ paiId: "O local de cima não existe mais." });
  if (!paiPermitido(d.tipo, pai?.tipo ?? null)) {
    throw new ErroValidacao({
      paiId: pai
        ? `Um ${ROTULO_TIPO[d.tipo].toLowerCase()} não pode ficar dentro de um ${ROTULO_TIPO[pai.tipo].toLowerCase()}.`
        : `Escolha em que local este ${ROTULO_TIPO[d.tipo].toLowerCase()} fica.`,
    });
  }
  if (d.id && d.paiId) {
    // Impede ciclos (um local dentro de si mesmo)
    let atual: string | null = d.paiId;
    while (atual) {
      if (atual === d.id) throw new ErroValidacao({ paiId: "Um local não pode ficar dentro dele mesmo." });
      const p: { paiId: string | null } | null = await db.local.findUnique({ where: { id: atual }, select: { paiId: true } });
      atual = p?.paiId ?? null;
    }
  }
  const repetido = await db.local.findUnique({ where: { codigo: d.codigo } });
  if (repetido && repetido.id !== d.id) throw new ErroValidacao({ codigo: `O código ${d.codigo} já é usado por “${repetido.nome}”.` });

  const dados = {
    nome: d.nome,
    codigo: d.codigo,
    tipo: d.tipo,
    paiId: d.paiId,
    descricao: d.descricao,
    responsavelId: d.responsavelId,
    ordem: d.ordem,
    ativo: d.ativo,
  };
  return db.$transaction(async (tx) => {
    const local = d.id
      ? await tx.local.update({ where: { id: d.id }, data: dados })
      : await tx.local.create({ data: { ...dados, createdById: usuarioId } });
    await auditar({ usuarioId, acao: d.id ? "atualizar" : "criar", entidade: "core.local", entidadeId: local.id, dados }, tx);
    return local;
  });
}
