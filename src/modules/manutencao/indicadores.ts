import type { StatusChamado } from "@/generated/prisma/enums";
import { STATUS_ABERTOS } from "./regras";

/**
 * Cálculos do painel e dos relatórios. Funções puras: recebem os chamados já filtrados
 * e devolvem os números, para poder testar sem banco.
 */
export interface ChamadoIndicador {
  status: StatusChamado;
  createdAt: Date;
  concluidoEm: Date | null;
  prazoEm: Date | null;
  categoria: string;
  local: string | null;
  nota: number | null;
}

export interface Indicadores {
  recebidos: number;
  concluidos: number;
  /** Horas até concluir: metade dos chamados concluídos levou até este tempo. */
  medianaHoras: number | null;
  /** Percentual dos concluídos que terminaram dentro do prazo (só os que tinham prazo). */
  noPrazoPct: number | null;
  satisfacaoMedia: number | null;
  avaliacoes: number;
  porCategoria: { nome: string; total: number }[];
  porLocal: { nome: string; total: number }[];
}

export function mediana(valores: number[]): number | null {
  if (!valores.length) return null;
  const v = [...valores].sort((a, b) => a - b);
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m]! : (v[m - 1]! + v[m]!) / 2;
}

function contar(itens: string[], limite?: number) {
  const mapa = new Map<string, number>();
  for (const i of itens) mapa.set(i, (mapa.get(i) ?? 0) + 1);
  const r = [...mapa].map(([nome, total]) => ({ nome, total })).sort((a, b) => b.total - a.total || a.nome.localeCompare(b.nome, "pt-BR"));
  return limite ? r.slice(0, limite) : r;
}

export function calcularIndicadores(chamados: ChamadoIndicador[]): Indicadores {
  const concluidos = chamados.filter((c) => c.status === "CONCLUIDO" && c.concluidoEm);
  const horas = concluidos.map((c) => (c.concluidoEm!.getTime() - c.createdAt.getTime()) / 3_600_000);
  const comPrazo = concluidos.filter((c) => c.prazoEm);
  const noPrazo = comPrazo.filter((c) => c.concluidoEm! <= c.prazoEm!).length;
  const notas = chamados.map((c) => c.nota).filter((n): n is number => n != null);
  // Duplicados e recusados não contam como demanda real por categoria/local
  const validos = chamados.filter((c) => c.status !== "DUPLICADO" && c.status !== "RECUSADO");
  return {
    recebidos: chamados.length,
    concluidos: concluidos.length,
    medianaHoras: mediana(horas),
    noPrazoPct: comPrazo.length ? Math.round((noPrazo / comPrazo.length) * 100) : null,
    satisfacaoMedia: notas.length ? Math.round((notas.reduce((a, b) => a + b, 0) / notas.length) * 10) / 10 : null,
    avaliacoes: notas.length,
    porCategoria: contar(validos.map((c) => c.categoria)),
    porLocal: contar(validos.map((c) => c.local ?? "Local não informado"), 10),
  };
}

/** Situação atual da fila (independe do período). */
export function resumoFila(abertos: { status: StatusChamado; prazoEm: Date | null }[], agora = new Date()) {
  const porStatus = Object.fromEntries(STATUS_ABERTOS.map((s) => [s, 0])) as Record<StatusChamado, number>;
  for (const c of abertos) if (c.status in porStatus) porStatus[c.status]++;
  return {
    total: abertos.length,
    vencidos: abertos.filter((c) => c.prazoEm && c.prazoEm < agora).length,
    porStatus,
  };
}

/** "3 h", "2 dias e 4 h" – tempo legível. */
export function formatarDuracao(horas: number | null): string {
  if (horas == null) return "–";
  if (horas < 1) return `${Math.max(1, Math.round(horas * 60))} min`;
  if (horas < 48) return `${Math.round(horas)} h`;
  const dias = Math.floor(horas / 24);
  const resto = Math.round(horas - dias * 24);
  return resto ? `${dias} dias e ${resto} h` : `${dias} dias`;
}

/** Linhas de CSV com ";" (padrão do Excel em pt-BR) e proteção contra fórmulas. */
export function paraCsv(cabecalho: string[], linhas: (string | number | null | undefined)[][]): string {
  const cel = (v: string | number | null | undefined) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return "\uFEFF" + [cabecalho, ...linhas].map((l) => l.map(cel).join(";")).join("\r\n") + "\r\n";
}
