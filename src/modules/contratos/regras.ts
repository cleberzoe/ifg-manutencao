import type { TipoContrato, TipoMarco } from "@/generated/prisma/enums";
import { diasEntre, somarDiasCal, somarMesesCal } from "./datas";

/** Antecedência, em dias, com que a equipe é avisada de cada prazo. */
export const AVISOS_DIAS = [120, 90, 60, 30, 15, 7, 0] as const;

/** Faixa de urgência de um prazo, para cor + texto. */
export type Urgencia = "passou" | "critico" | "atencao" | "proximo" | "tranquilo";

export function urgencia(dias: number): Urgencia {
  if (dias < 0) return "passou";
  if (dias <= 30) return "critico";
  if (dias <= 60) return "atencao";
  if (dias <= 120) return "proximo";
  return "tranquilo";
}

/** Primeiro aniversário da data-base que cai depois de "apos" (repactuação e reajuste são anuais). */
export function proximoAniversario(dataBase: Date, apos: Date): Date {
  let anos = Math.max(1, apos.getUTCFullYear() - dataBase.getUTCFullYear() - 1);
  let d = somarMesesCal(dataBase, 12 * anos);
  while (d.getTime() <= apos.getTime()) d = somarMesesCal(dataBase, 12 * ++anos);
  return d;
}

/** Contratos em que a revisão anual de preço é repactuação (custos de mão de obra) e não reajuste por índice. */
export const usaRepactuacao = (tipo: TipoContrato) => tipo === "SERVICO_DEDICACAO_EXCLUSIVA";

interface DadosVigencia {
  tipo: TipoContrato;
  vigenciaInicio: Date;
  vigenciaFim: Date;
  prorrogavel: boolean;
  vigenciaMaxima: Date | null;
  dataBase: Date | null;
}

export interface MarcoSugerido {
  tipo: TipoMarco;
  titulo: string;
  dataPrevista: Date;
}

/**
 * Marcos criados junto com o contrato:
 * - prorrogação, com data no fim da vigência (se o contrato pode ser prorrogado e ainda cabe no limite);
 * - repactuação ou reajuste no primeiro aniversário da data-base (ou do início da vigência).
 */
export function marcosIniciais(c: DadosVigencia, hojeCal: Date): MarcoSugerido[] {
  const r: MarcoSugerido[] = [];
  const prox = proximaProrrogacao(c);
  if (prox) r.push(prox);
  const revisao = proximaRevisao(c, hojeCal);
  if (revisao) r.push(revisao);
  return r;
}

export function proximaProrrogacao(c: Pick<DadosVigencia, "prorrogavel" | "vigenciaFim" | "vigenciaMaxima">): MarcoSugerido | null {
  if (!c.prorrogavel) return null;
  if (c.vigenciaMaxima && c.vigenciaFim.getTime() >= c.vigenciaMaxima.getTime()) return null;
  return { tipo: "PRORROGACAO", titulo: "Prorrogação da vigência", dataPrevista: c.vigenciaFim };
}

export function proximaRevisao(c: Pick<DadosVigencia, "tipo" | "vigenciaInicio" | "vigenciaFim" | "dataBase">, apos: Date): MarcoSugerido | null {
  if (c.tipo === "SERVICO_ESCOPO" || c.tipo === "OBRA" || c.tipo === "FORNECIMENTO") {
    // Também têm reajuste, mas só se durarem mais de um ano
    if (diasEntre(c.vigenciaInicio, c.vigenciaFim) < 365) return null;
  }
  const base = c.dataBase ?? c.vigenciaInicio;
  const data = proximoAniversario(base, somarDiasCal(apos, -1));
  // Só faz sentido se o contrato ainda estiver vigente nessa data
  if (data.getTime() > c.vigenciaFim.getTime()) return null;
  return usaRepactuacao(c.tipo)
    ? { tipo: "REPACTUACAO", titulo: "Repactuação anual", dataPrevista: data }
    : { tipo: "REAJUSTE", titulo: "Reajuste anual", dataPrevista: data };
}

/** Se hoje é dia de avisar sobre um prazo (120, 90, 60, 30, 15, 7 dias antes, e no dia). */
export const diaDeAvisar = (dias: number) => (AVISOS_DIAS as readonly number[]).includes(dias);
