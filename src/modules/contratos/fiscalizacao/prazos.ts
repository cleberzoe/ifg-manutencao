import { somarDiasCal } from "../datas";

/** Domingo de Páscoa (algoritmo de Meeus/Jones/Butcher), meia-noite UTC. */
export function pascoa(ano: number): Date {
  const a = ano % 19;
  const b = Math.floor(ano / 100);
  const c = ano % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31);
  const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(ano, mes - 1, dia));
}

/**
 * Feriados nacionais (Lei 662/1949, Lei 6.802/1980, Lei 14.759/2023 e Paixão de Cristo).
 * Carnaval e Corpus Christi são ponto facultativo e não entram.
 */
export function feriadosNacionais(ano: number): Set<string> {
  const fixos = ["01-01", "04-21", "05-01", "09-07", "10-12", "11-02", "11-15", "11-20", "12-25"].map((md) => `${ano}-${md}`);
  const paixao = somarDiasCal(pascoa(ano), -2).toISOString().slice(0, 10);
  return new Set([...fixos, paixao]);
}

export function diaUtil(d: Date): boolean {
  const s = d.getUTCDay();
  if (s === 0 || s === 6) return false;
  return !feriadosNacionais(d.getUTCFullYear()).has(d.toISOString().slice(0, 10));
}

/** Soma n dias úteis, contando a partir do dia seguinte. */
export function somarDiasUteis(inicio: Date, n: number): Date {
  let d = inicio;
  let restam = n;
  while (restam > 0) {
    d = somarDiasCal(d, 1);
    if (diaUtil(d)) restam--;
  }
  return d;
}

export interface PrazosPagamento {
  dias: 5 | 10;
  limiteLiquidacao: Date | null;
  limitePagamento: Date | null;
  /** Prazo do Termo de Referência (dias corridos após a liquidação), para conferir. */
  limiteTermoReferencia: Date | null;
  divergente: boolean;
}

/**
 * IN SEGES/ME nº 77/2022, art. 7º: 10 dias úteis para liquidar (do recebimento da nota) e
 * 10 dias úteis para pagar (da liquidação), reduzidos à metade quando o valor da contratação
 * não passa do limite do art. 75, II, da Lei 14.133.
 */
export function prazosPagamento(p: {
  recebimento: Date | null;
  liquidacao: Date | null;
  valorContratacaoCentavos: number;
  limitePequenosCredoresCentavos: number;
  prazoTermoReferenciaDias?: number | null;
}): PrazosPagamento {
  const dias = p.valorContratacaoCentavos <= p.limitePequenosCredoresCentavos ? 5 : 10;
  const limiteLiquidacao = p.recebimento ? somarDiasUteis(p.recebimento, dias) : null;
  const base = p.liquidacao ?? limiteLiquidacao;
  const limitePagamento = base ? somarDiasUteis(base, dias) : null;
  const limiteTermoReferencia = base && p.prazoTermoReferenciaDias ? somarDiasCal(base, p.prazoTermoReferenciaDias) : null;
  const divergente = !!(limitePagamento && limiteTermoReferencia && limiteTermoReferencia.getTime() !== limitePagamento.getTime());
  return { dias, limiteLiquidacao, limitePagamento, limiteTermoReferencia, divergente };
}

/** Limite do art. 75, II, da Lei 14.133 em 2026 (Decreto nº 12.807/2025): R$ 65.492,11. */
export const LIMITE_PEQUENOS_CREDORES_2026 = 6_549_211;
