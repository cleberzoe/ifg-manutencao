import type { Prioridade, StatusChamado } from "@/generated/prisma/enums";
import { PRIORIDADES, STATUS, STATUS_ABERTOS } from "../regras";
import type { FiltroChamados } from "./chamados";

type SP = Record<string, string | string[] | undefined>;
const lista = (v: string | string[] | undefined) => (Array.isArray(v) ? v : v ? v.split(",") : []);

/** Lê os filtros da URL (?status=..&prioridade=..&local=..&responsavel=eu&prazo=vencidos&q=..). */
export function lerFiltro(sp: SP, usuarioId: string): FiltroChamados {
  const status = lista(sp.status).filter((s): s is StatusChamado => STATUS.includes(s as StatusChamado));
  const prioridade = lista(sp.prioridade).filter((s): s is Prioridade => PRIORIDADES.includes(s as Prioridade));
  const one = (k: string) => (typeof sp[k] === "string" && sp[k] ? (sp[k] as string) : undefined);
  const resp = one("responsavel");
  const data = (k: string) => {
    const v = one(k);
    const d = v ? new Date(`${v}T00:00:00-03:00`) : undefined;
    return d && !isNaN(d.getTime()) ? d : undefined;
  };
  const ate = data("ate");
  return {
    status: status.length ? status : sp.status === "todos" ? undefined : STATUS_ABERTOS,
    prioridade: prioridade.length ? prioridade : undefined,
    categoriaId: one("categoria"),
    localId: one("local"),
    responsavelId: resp === "eu" ? usuarioId : resp,
    prazo: one("prazo") === "vencidos" ? "vencidos" : one("prazo") === "vencendo" ? "vencendo" : undefined,
    busca: one("q"),
    de: data("de"),
    ate: ate ? new Date(ate.getTime() + 86_399_999) : undefined,
  };
}
