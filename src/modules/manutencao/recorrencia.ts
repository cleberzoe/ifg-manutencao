import type { Periodicidade } from "@/generated/prisma/enums";

export const ROTULO_PERIODICIDADE: Record<Periodicidade, [string, string]> = {
  DIARIA: ["dia", "dias"],
  SEMANAL: ["semana", "semanas"],
  MENSAL: ["mês", "meses"],
  ANUAL: ["ano", "anos"],
};

export function descreverPeriodicidade(p: Periodicidade, intervalo: number) {
  const [um, varios] = ROTULO_PERIODICIDADE[p];
  return intervalo === 1 ? `Todo ${um === "semana" ? "semana" : um}`.replace("Todo semana", "Toda semana") : `A cada ${intervalo} ${varios}`;
}

/**
 * Próxima data da recorrência. Para meses, mantém o dia do mês de origem
 * (31/01 + 1 mês = 28/02 ou 29/02), sem "escorregar" o dia nas seguintes.
 */
export function proximaData(base: Date, p: Periodicidade, intervalo: number, diaOriginal = base.getUTCDate()): Date {
  const d = new Date(base);
  switch (p) {
    case "DIARIA":
      d.setUTCDate(d.getUTCDate() + intervalo);
      return d;
    case "SEMANAL":
      d.setUTCDate(d.getUTCDate() + 7 * intervalo);
      return d;
    case "MENSAL":
    case "ANUAL": {
      const meses = p === "MENSAL" ? intervalo : 12 * intervalo;
      const alvo = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + meses, 1, d.getUTCHours(), d.getUTCMinutes()));
      const ultimoDia = new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0)).getUTCDate();
      alvo.setUTCDate(Math.min(diaOriginal, ultimoDia));
      return alvo;
    }
  }
}

/** Datas de ocorrência entre "desde" (inclusive) e "ate" (inclusive). */
export function ocorrencias(inicio: Date, p: Periodicidade, intervalo: number, desde: Date, ate: Date, limite = 500): Date[] {
  const r: Date[] = [];
  const dia = inicio.getUTCDate();
  let d = new Date(inicio);
  while (d <= ate && r.length < limite) {
    if (d >= desde) r.push(d);
    d = proximaData(d, p, intervalo, dia);
  }
  return r;
}
