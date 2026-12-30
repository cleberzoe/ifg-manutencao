import { env } from "@/core/env";

/**
 * Cliente da API do SUAP (somente leitura). Documentação: https://suap.ifg.edu.br/api/docs/
 * Usa GET /api/v2/rh/unidades-organizacionais/ e GET /api/v2/rh/servidores/.
 */

/** Erro com texto pronto para mostrar na tela. */
export class ErroSuap extends Error {}

export interface UnidadeDoSuap {
  sigla: string;
  nome: string;
}

export interface PessoaDoSuap {
  matricula: string;
  nome: string;
  campus: string;
  setor: string | null;
  cargo: string | null;
  email: string | null;
}

type Json = Record<string, unknown>;

export const semAcento = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

const MINUSCULAS = new Set(["a", "e", "o", "de", "da", "do", "das", "dos", "em", "para", "com"]);

/** "MARIA DA SILVA" vira "Maria da Silva". Texto que já tem minúsculas fica como está. */
export function arrumarCaixa(t: string): string {
  const limpo = t.replace(/\s+/g, " ").trim();
  if (limpo !== limpo.toUpperCase()) return limpo;
  return limpo
    .toLowerCase()
    .split(" ")
    .map((p, i) => (i > 0 && MINUSCULAS.has(p) ? p : p.replace(/(^|[-'(])\p{L}/gu, (l) => l.toUpperCase())))
    .join(" ");
}

/** O SUAP devolve alguns campos ora como texto, ora como objeto com sigla e nome. */
function texto(v: unknown): string | null {
  if (typeof v === "string") return v.trim() || null;
  if (typeof v === "number") return String(v);
  if (v && typeof v === "object") return texto((v as Json).sigla) ?? texto((v as Json).nome);
  return null;
}

/** Devolve null para quem não é servidor em atividade (estagiário, aposentado, pensionista) ou veio sem nome ou matrícula. */
export function lerPessoa(r: Json, campusPedido?: string): PessoaDoSuap | null {
  const matricula = texto(r.matricula);
  const nome = texto(r.nome);
  const campus = texto(r.campus) ?? campusPedido;
  if (!matricula || !nome || !campus) return null;
  if ([r.categoria, r.situacao].some((v) => /^(estagi|aposentad|pensionista|instituidor)/.test(semAcento(texto(v) ?? "")))) return null;
  const cargo = texto(r.cargo)?.replace(/\s*\(PCIFE\)/i, "").replace(/\s+-\s+\d+$/, "");
  return {
    matricula,
    nome: arrumarCaixa(nome),
    campus,
    setor: texto(r.setor_suap) ?? texto(r.setor),
    cargo: cargo ? arrumarCaixa(cargo) : null,
    email: texto(r.email)?.toLowerCase() ?? null,
  };
}

/** Lista paginada do SUAP ({ results, next }) ou lista simples. */
export function lerLista(corpo: unknown): { itens: Json[]; temMais: boolean } {
  if (Array.isArray(corpo)) return { itens: corpo as Json[], temMais: false };
  const c = corpo as Json | null;
  if (c && Array.isArray(c.results)) return { itens: c.results as Json[], temMais: Boolean(c.next) };
  throw new ErroSuap("O SUAP respondeu num formato que o sistema não reconhece.");
}

const TEMPO_PEDIDO_MS = 15_000;
const TEMPO_TOTAL_MS = 50_000;
const MAX_PAGINAS = 500;

async function pedir(caminho: string, opcoes: RequestInit = {}): Promise<Response> {
  let r: Response;
  try {
    r = await fetch(`${env().SUAP_URL}${caminho}`, {
      ...opcoes,
      headers: { Accept: "application/json", ...opcoes.headers },
      cache: "no-store",
      redirect: "manual",
      signal: AbortSignal.timeout(TEMPO_PEDIDO_MS),
    });
  } catch (e) {
    console.error("[suap]", caminho, e instanceof Error ? e.message : e);
    throw new ErroSuap("O SUAP não respondeu. Tente de novo em alguns minutos.");
  }
  // Página em vez de dados: a proteção contra robôs do SUAP desvia o pedido para uma verificação
  const tipo = r.headers.get("content-type") ?? "";
  if ((r.status >= 300 && r.status < 400) || (r.status < 500 && !tipo.includes("json"))) {
    console.error("[suap]", caminho, r.status, tipo);
    throw new ErroSuap("A proteção contra robôs do SUAP barrou a consulta. A equipe de TI do IFG precisa liberar o acesso deste sistema.");
  }
  return r;
}

let sessao: string | null = null;

async function autorizacao(): Promise<string> {
  const e = env();
  // Token JWT tem três partes separadas por ponto; o token simples do SUAP, não
  if (e.SUAP_TOKEN) return `${e.SUAP_TOKEN.split(".").length === 3 ? "Bearer" : "Token"} ${e.SUAP_TOKEN}`;
  if (!e.SUAP_USUARIO || !e.SUAP_SENHA) throw new ErroSuap("A busca no SUAP ainda não está configurada.");
  if (sessao) return sessao;
  const r = await pedir("/api/v2/autenticacao/token/", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: e.SUAP_USUARIO, password: e.SUAP_SENHA }),
  });
  const corpo = r.ok ? ((await r.json()) as Json) : null;
  const token = texto(corpo?.access) ?? texto(corpo?.token);
  if (!token) throw new ErroSuap("O SUAP recusou o usuário ou a senha configurados.");
  return (sessao = `Bearer ${token}`);
}

async function ler(caminho: string): Promise<unknown> {
  let r = await pedir(caminho, { headers: { Authorization: await autorizacao() } });
  if (r.status === 401 && sessao) {
    // A sessão venceu: entra de novo uma vez
    sessao = null;
    r = await pedir(caminho, { headers: { Authorization: await autorizacao() } });
  }
  if (r.status === 401) throw new ErroSuap("O SUAP recusou a credencial configurada. Ela pode ter vencido.");
  if (r.status === 403) throw new ErroSuap("A conta configurada não tem permissão no SUAP para ver a lista de servidores.");
  if (!r.ok) {
    console.error("[suap]", caminho, r.status);
    throw new ErroSuap("O SUAP respondeu com erro. Tente de novo em alguns minutos.");
  }
  return r.json();
}

async function lerTudo(caminho: string, filtros: Record<string, string> = {}): Promise<Json[]> {
  const fim = Date.now() + TEMPO_TOTAL_MS;
  const tudo: Json[] = [];
  for (let pagina = 1; pagina <= MAX_PAGINAS; pagina++) {
    if (Date.now() > fim) break;
    // Só o número da página muda: o endereço "next" da resposta não é seguido, para o token não sair do SUAP
    const { itens, temMais } = lerLista(await ler(`${caminho}?${new URLSearchParams({ ...filtros, limit: "100", page: String(pagina) })}`));
    tudo.push(...itens);
    if (!temMais) return tudo;
  }
  throw new ErroSuap("A lista do SUAP demorou demais para chegar. Escolha um câmpus de cada vez.");
}

export async function listarUnidades(): Promise<UnidadeDoSuap[]> {
  return (await lerTudo("/api/v2/rh/unidades-organizacionais/")).flatMap((u) => {
    const sigla = texto(u.sigla);
    return sigla ? [{ sigla, nome: arrumarCaixa(texto(u.nome) ?? sigla) }] : [];
  });
}

/** Servidores de uma unidade (sigla) ou, sem ela, de todo o IFG. */
export async function listarServidores(campus?: string): Promise<PessoaDoSuap[]> {
  const itens = await lerTudo("/api/v2/rh/servidores/", campus ? { campus } : {});
  return itens.flatMap((i) => lerPessoa(i, campus) ?? []);
}
