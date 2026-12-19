import { db } from "@/core/db";
import { calcularIndicadores, resumoFila } from "../indicadores";
import { STATUS_ABERTOS } from "../regras";
import { chaveDia, inicioDoDia, somarDias } from "../datas";
import { whereChamados, type FiltroChamados } from "./chamados";

type SP = Record<string, string | string[] | undefined>;

export interface FiltroRelatorio {
  de: Date;
  ate: Date;
  localId?: string;
  categoriaId?: string;
  responsavelId?: string;
}

/** Período padrão: últimos 30 dias. Datas no fuso de Brasília. */
export function lerFiltroRelatorio(sp: SP, agora = new Date()): FiltroRelatorio {
  const one = (k: string) => (typeof sp[k] === "string" && sp[k] ? (sp[k] as string) : undefined);
  const data = (k: string) => {
    const v = one(k);
    const d = v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T00:00:00-03:00`) : undefined;
    return d && !isNaN(d.getTime()) ? d : undefined;
  };
  const ate = data("ate") ?? inicioDoDia(agora);
  let de = data("de") ?? somarDias(inicioDoDia(agora), -29);
  if (de > ate) de = ate;
  return { de, ate: new Date(ate.getTime() + 86_399_999), localId: one("local"), categoriaId: one("categoria"), responsavelId: one("responsavel") };
}

export function filtroParaQuery(f: FiltroRelatorio): string {
  const q = new URLSearchParams({ de: chaveDia(f.de), ate: chaveDia(f.ate) });
  if (f.localId) q.set("local", f.localId);
  if (f.categoriaId) q.set("categoria", f.categoriaId);
  if (f.responsavelId) q.set("responsavel", f.responsavelId);
  return q.toString();
}

const base = (f: FiltroRelatorio): FiltroChamados => ({ localId: f.localId, categoriaId: f.categoriaId, responsavelId: f.responsavelId });

export async function dadosDoPainel(f: FiltroRelatorio) {
  const [doPeriodo, abertos] = await Promise.all([
    db.chamado.findMany({
      where: await whereChamados({ ...base(f), de: f.de, ate: f.ate }),
      select: {
        status: true,
        createdAt: true,
        concluidoEm: true,
        prazoEm: true,
        categoria: { select: { nome: true } },
        local: { select: { nome: true } },
        localTexto: true,
        avaliacao: { select: { nota: true } },
      },
    }),
    db.chamado.findMany({ where: await whereChamados({ ...base(f), status: STATUS_ABERTOS }), select: { status: true, prazoEm: true } }),
  ]);
  const indicadores = calcularIndicadores(
    doPeriodo.map((c) => ({
      status: c.status,
      createdAt: c.createdAt,
      concluidoEm: c.concluidoEm,
      prazoEm: c.prazoEm,
      categoria: c.categoria.nome,
      local: c.local?.nome ?? c.localTexto,
      nota: c.avaliacao?.nota ?? null,
    })),
  );
  return { indicadores, fila: resumoFila(abertos) };
}
