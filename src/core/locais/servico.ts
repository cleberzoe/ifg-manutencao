import { randomUUID } from "node:crypto";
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

// ---------------------------------------------------------------------------
// Duplicar locais

const MAX_CODIGO = 20;

/** Encaixa o código em 20 caracteres, mantendo o final (o sufixo que o diferencia). */
function caberCodigo(base: string, sufixo = ""): string {
  const espaco = MAX_CODIGO - sufixo.length;
  return normalizarCodigo(base.slice(0, Math.max(1, espaco)) + sufixo) || sufixo.replace(/^-/, "");
}

/**
 * Sugere um código livre a partir de outro.
 * Se termina em número, soma 1 (B-T-LAB1 → B-T-LAB2); senão, acrescenta -2, -3…
 */
export function sugerirCodigo(codigo: string, usados: Set<string>): string {
  const m = /^(.*?)(\d+)$/.exec(codigo);
  const base = m ? (m[1] ?? "") : `${codigo}-`;
  let n = m ? Number(m[2]) + 1 : 2;
  for (;;) {
    const c = caberCodigo(base, String(n));
    if (!usados.has(c)) return c;
    n++;
  }
}

export interface ItemCopia {
  origemId: string;
  /** id do local de origem que fica acima deste na cópia (null = é a raiz da cópia). */
  paiOrigemId: string | null;
  nome: string;
  codigo: string;
}

/**
 * Planeja a cópia de um local (e, se pedido, de tudo que fica dentro dele).
 * Os códigos dos locais de dentro trocam o começo do código antigo pelo novo
 * (B-T-LAB1 dentro de B-T, copiado como B-1, vira B-1-LAB1). Quando não dá,
 * recebem um código livre sugerido.
 */
export function planejarCopia(
  raiz: Pick<Local, "id" | "codigo">,
  descendentes: Pick<Local, "id" | "codigo" | "nome" | "paiId">[],
  novo: { nome: string; codigo: string },
  usados: Set<string>,
): ItemCopia[] {
  const ocupados = new Set(usados);
  ocupados.add(novo.codigo);
  const itens: ItemCopia[] = [{ origemId: raiz.id, paiOrigemId: null, nome: novo.nome, codigo: novo.codigo }];
  const porPai = new Map<string, typeof descendentes>();
  for (const d of descendentes) {
    if (!d.paiId) continue;
    porPai.set(d.paiId, [...(porPai.get(d.paiId) ?? []), d]);
  }
  const visitar = (paiId: string) => {
    for (const f of porPai.get(paiId) ?? []) {
      let codigo = f.codigo.startsWith(`${raiz.codigo}-`) ? caberCodigo(novo.codigo + f.codigo.slice(raiz.codigo.length)) : "";
      if (!codigo || ocupados.has(codigo)) codigo = sugerirCodigo(f.codigo, ocupados);
      ocupados.add(codigo);
      itens.push({ origemId: f.id, paiOrigemId: paiId, nome: f.nome, codigo });
      visitar(f.id);
    }
  };
  visitar(raiz.id);
  return itens;
}

/** Todos os locais que ficam dentro de um local, em qualquer nível. */
export async function descendentesDe(id: string): Promise<Local[]> {
  const todos = await db.local.findMany();
  const resultado: Local[] = [];
  let fronteira = [id];
  while (fronteira.length) {
    const filhos = todos.filter((l) => l.paiId && fronteira.includes(l.paiId));
    resultado.push(...filhos);
    fronteira = filhos.map((f) => f.id);
  }
  return resultado;
}

export const schemaDuplicar = z.object({
  origemId: z.string().min(1),
  nome: z.string().trim().min(2, "Informe o nome da cópia."),
  codigo: z
    .string()
    .transform(normalizarCodigo)
    .pipe(z.string().min(1, "Informe um código curto para a cópia.").max(MAX_CODIGO, "Use no máximo 20 caracteres.")),
  incluirDentro: z
    .string()
    .optional()
    .transform((v) => v === "sim"),
});

/** Cria a cópia. Devolve o local copiado (a raiz) e quantos locais foram criados. */
export async function duplicarLocal(d: z.infer<typeof schemaDuplicar>, usuarioId: string): Promise<{ local: Local; total: number }> {
  const origem = await db.local.findUnique({ where: { id: d.origemId } });
  if (!origem) throw new ErroValidacao({ nome: "O local de origem não existe mais." });
  const repetido = await db.local.findUnique({ where: { codigo: d.codigo } });
  if (repetido) throw new ErroValidacao({ codigo: `O código ${d.codigo} já é usado por “${repetido.nome}”.` });

  const descendentes = d.incluirDentro ? await descendentesDe(origem.id) : [];
  const usados = new Set((await db.local.findMany({ select: { codigo: true } })).map((l) => l.codigo));
  const plano = planejarCopia(origem, descendentes, { nome: d.nome, codigo: d.codigo }, usados);
  const porId = new Map([origem, ...descendentes].map((l) => [l.id, l]));

  // Os ids são gerados aqui para gravar tudo de uma vez (rápido mesmo com muitos ambientes).
  const novoId = new Map(plano.map((p) => [p.origemId, randomUUID()]));
  const dados = plano.map((item) => {
    const o = porId.get(item.origemId)!;
    return {
      id: novoId.get(item.origemId)!,
      nome: item.nome,
      codigo: item.codigo,
      tipo: o.tipo,
      paiId: item.paiOrigemId ? novoId.get(item.paiOrigemId)! : o.paiId,
      descricao: o.descricao,
      responsavelId: o.responsavelId,
      ordem: o.ordem,
      ativo: o.ativo,
      createdById: usuarioId,
    };
  });
  return db.$transaction(async (tx) => {
    await tx.local.createMany({ data: dados });
    const local = await tx.local.findUniqueOrThrow({ where: { id: dados[0]!.id } });
    await auditar(
      { usuarioId, acao: "duplicar", entidade: "core.local", entidadeId: local.id, dados: { origemId: origem.id, criados: plano.map((p) => p.codigo) } },
      tx,
    );
    return { local, total: plano.length };
  });
}
