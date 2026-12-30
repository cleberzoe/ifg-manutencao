import { z } from "zod";
import { db } from "@/core/db";
import { auditar } from "@/core/auditoria";
import { env, suapHabilitado } from "@/core/env";
import { arrumarCaixa, ErroSuap, lerPessoa, listarServidores, listarUnidades, semAcento, type PessoaDoSuap, type UnidadeDoSuap } from "./suap";

/**
 * Cópia local da lista do SUAP, que chega por dois caminhos: pela extensão do Chrome (receberLista)
 * ou, com uma credencial configurada, pela API. Neste caso, a primeira busca num câmpus traz a lista dele; as seguintes usam
 * a cópia por 24 h. Assim a busca é imediata e continua funcionando se o SUAP estiver fora do ar.
 */
const VALIDADE_MS = 24 * 60 * 60 * 1000;
const MAX_RESULTADOS = 50;

export interface PessoaEncontrada {
  matricula: string;
  nome: string;
  cargo: string | null;
  setor: string | null;
  email: string | null;
  campus: string; // nome da unidade
  /** Preenchido quando a pessoa já está no cadastro do sistema. */
  servidorId: string | null;
}

export interface ResultadoBusca {
  pessoas: PessoaEncontrada[];
  total: number;
  atualizadoEm: string | null;
  unidades: UnidadeDoSuap[];
  /** Unidade usada na busca ("" = todas). */
  campus: string;
  erro?: string;
}

export function unidadePadrao(unidades: UnidadeDoSuap[], sigla?: string): UnidadeDoSuap | undefined {
  if (sigla) {
    const s = unidades.find((u) => semAcento(u.sigla) === semAcento(sigla));
    if (s) return s;
  }
  return unidades.find((u) => semAcento(u.nome).includes("senador canedo"));
}

async function lerUnidades() {
  return db.unidadeSuap.findMany({ orderBy: { nome: "asc" } });
}

async function copiarUnidades() {
  const lista = await listarUnidades();
  if (!lista.length) throw new ErroSuap("O SUAP não devolveu a lista de câmpus.");
  await db.$transaction(lista.map((u) => db.unidadeSuap.upsert({ where: { sigla: u.sigla }, create: u, update: { nome: u.nome } })));
}

async function copiarServidores(campus: string) {
  const unidades = await lerUnidades();
  // O campo "campus" do servidor pode vir como sigla ou como nome
  const siglas = new Map(unidades.flatMap((u) => [[semAcento(u.nome), u.sigla], [semAcento(u.sigla), u.sigla]] as const));
  const dados = (await listarServidores(campus || undefined)).map((p) => ({ ...p, campus: siglas.get(semAcento(p.campus)) ?? p.campus }));
  if (!dados.length) throw new ErroSuap("O SUAP não devolveu servidores para essa escolha.");
  if (campus && !dados.some((d) => d.campus === campus)) throw new ErroSuap("O SUAP devolveu servidores de outra unidade. Tente “Todos os câmpus e Reitoria”.");
  await gravarCopia(campus, dados);
}

/** Troca a cópia de uma unidade (ou de todas, com "") pela lista nova. */
async function gravarCopia(campus: string, pessoas: PessoaDoSuap[]) {
  await db.$transaction([
    db.servidorSuap.deleteMany({ where: campus ? { OR: [{ campus }, { matricula: { in: pessoas.map((p) => p.matricula) } }] } : {} }),
    db.servidorSuap.createMany({ data: pessoas.map((p) => ({ ...p, busca: semAcento(p.nome) })), skipDuplicates: true }),
    db.unidadeSuap.updateMany({ where: campus ? { sigla: campus } : {}, data: { sincronizadaEm: new Date() } }),
  ]);
}

const curto = z.string().trim().max(200);

/** Lista completa de um câmpus, lida pela extensão na tela "Servidores" do SUAP. */
export const schemaLista = z.object({
  unidade: curto.min(3),
  pessoas: z
    .array(z.object({ matricula: z.string().regex(/^\d{5,8}$/), nome: curto.min(3), email: curto, cargo: curto, situacao: curto, setor: curto }))
    .min(1)
    .max(5000),
});

/** Sigla mais comum no começo dos setores: "SEN-GA" e "SEN-CRA" dão "SEN". */
export function siglaDosSetores(setores: string[]): string | null {
  const vezes = new Map<string, number>();
  for (const s of setores) {
    const [sigla, resto] = s.split("-");
    if (sigla && resto) vezes.set(sigla, (vezes.get(sigla) ?? 0) + 1);
  }
  return [...vezes].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

export async function receberLista(lista: z.infer<typeof schemaLista>, usuarioId: string) {
  const unidades = await lerUnidades();
  const nome = arrumarCaixa(lista.unidade);
  let sigla = unidades.find((u) => semAcento(u.nome) === semAcento(nome))?.sigla;
  if (!sigla) {
    const s = siglaDosSetores(lista.pessoas.map((p) => p.setor));
    sigla = s && !unidades.some((u) => u.sigla === s) ? s : nome;
    await db.unidadeSuap.create({ data: { sigla, nome } });
  }
  const pessoas = lista.pessoas.flatMap((p) => lerPessoa({ ...p, campus: sigla }) ?? []);
  if (!pessoas.length) throw new ErroSuap("A lista não tem servidores em atividade.");
  await gravarCopia(sigla, pessoas);
  await auditar({ usuarioId, acao: "importar", entidade: "core.servidor_suap", entidadeId: sigla, dados: { fonte: "Extensão do Chrome", unidade: nome, total: pessoas.length } });
  return { sigla, unidade: nome, total: pessoas.length };
}

/** O que a tela precisa antes da primeira busca (não consulta o SUAP). */
export async function estadoInicialSuap() {
  const unidades = (await lerUnidades()).map(({ sigla, nome }) => ({ sigla, nome }));
  return { ligado: suapHabilitado(), unidades, campus: unidadePadrao(unidades, env().SUAP_CAMPUS)?.sigla ?? null };
}

/**
 * Busca por nome ou matrícula. `campus`: sigla, "" para todos, ou "padrao" quando a tela ainda não
 * conhece as unidades (primeira busca do sistema).
 */
export async function buscarNoSuap(p: { campus: string; texto: string; atualizar?: boolean }): Promise<ResultadoBusca> {
  let erro: string | undefined;
  let unidades = await lerUnidades();
  let campus = p.campus;
  const tentar = async (f: () => Promise<void>) => {
    try {
      await f();
    } catch (e) {
      if (!(e instanceof ErroSuap)) throw e;
      erro = e.message;
    }
  };

  // Sem credencial da API, só vale o que a extensão já trouxe
  const ligado = suapHabilitado();
  if (ligado && (!unidades.length || p.atualizar)) {
    await tentar(copiarUnidades);
    unidades = await lerUnidades();
  }
  if (campus === "padrao") {
    const u = unidadePadrao(unidades, env().SUAP_CAMPUS);
    campus = u?.sigla ?? "";
    if (!u && !erro) erro = "Não achei o Câmpus Senador Canedo na lista do SUAP. Escolha o câmpus na lista.";
  }
  if (campus && !unidades.some((u) => u.sigla === campus)) campus = "";

  // "Todos" só está em dia quando cada unidade foi copiada; a mais antiga manda
  const datas = (campus ? unidades.filter((u) => u.sigla === campus) : unidades).map((u) => u.sincronizadaEm?.getTime() ?? 0);
  let copiadaEm = datas.length ? Math.min(...datas) : 0;
  if (ligado && !erro && (p.atualizar || Date.now() - copiadaEm > VALIDADE_MS)) {
    await tentar(async () => {
      await copiarServidores(campus);
      copiadaEm = Date.now();
    });
  }

  const termos = semAcento(p.texto).split(" ").filter(Boolean);
  const where = {
    ...(campus ? { campus } : {}),
    AND: termos.map((t) => ({ OR: [{ busca: { contains: t } }, { matricula: { startsWith: t } }] })),
  };
  const [achados, total] = await Promise.all([
    db.servidorSuap.findMany({ where, orderBy: { busca: "asc" }, take: MAX_RESULTADOS }),
    db.servidorSuap.count({ where }),
  ]);
  const cadastrados = new Map(
    (await db.servidor.findMany({ where: { siape: { in: achados.map((a) => a.matricula) } }, select: { id: true, siape: true } })).map((s) => [s.siape, s.id]),
  );
  const nomes = new Map(unidades.map((u) => [u.sigla, u.nome]));
  return {
    pessoas: achados.map((a) => ({
      matricula: a.matricula,
      nome: a.nome,
      cargo: a.cargo,
      setor: a.setor,
      email: a.email,
      campus: nomes.get(a.campus) ?? a.campus,
      servidorId: cadastrados.get(a.matricula) ?? null,
    })),
    total,
    atualizadoEm: copiadaEm ? new Date(copiadaEm).toISOString() : null,
    unidades: unidades.map(({ sigla, nome }) => ({ sigla, nome })),
    campus,
    erro,
  };
}
