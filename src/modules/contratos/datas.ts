/**
 * Datas de calendário dos contratos (vigência, prazos). São guardadas como DATE,
 * à meia-noite UTC, e mostradas sem conversão de fuso para não "voltar um dia".
 */

const fmtDia = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "UTC" });
const fmtDiaLongo = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const fmtMoeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export const formatarDia = (d: Date) => fmtDia.format(d);
export const formatarDiaLongo = (d: Date) => fmtDiaLongo.format(d);

/** "2026-03-01" → Date (meia-noite UTC). Devolve null se inválida. */
export function lerDia(s: string | null | undefined): Date | null {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = new Date(`${s}T00:00:00Z`);
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s ? null : d;
}

/** Date → "2026-03-01" (para <input type="date">). */
export const paraInput = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : "");

/** Hoje, no calendário de Brasília, como meia-noite UTC. */
export function hoje(agora = new Date()): Date {
  const s = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(agora);
  return new Date(`${s}T00:00:00Z`);
}

export const somarDiasCal = (d: Date, n: number) => new Date(d.getTime() + n * 86_400_000);

/** Soma meses mantendo o dia (31/01 + 1 mês = 28 ou 29/02). */
export function somarMesesCal(d: Date, n: number): Date {
  const ano = d.getUTCFullYear();
  const mes = d.getUTCMonth() + n;
  const ultimo = new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate();
  return new Date(Date.UTC(ano, mes, Math.min(d.getUTCDate(), ultimo)));
}

export const diasEntre = (de: Date, ate: Date) => Math.round((ate.getTime() - de.getTime()) / 86_400_000);

export function formatarMoeda(v: { toString(): string } | number | null | undefined): string {
  if (v === null || v === undefined) return "–";
  return fmtMoeda.format(Number(v.toString()));
}

/** "1.234.567,89" ou "1234567.89" → "1234567.89" (texto, para Decimal). null se vazio ou inválido. */
export function lerMoeda(s: string | null | undefined): string | null {
  if (!s) return null;
  let t = s.replace(/[R$\s]/g, "");
  if (!t) return null;
  if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
  return /^\d+(\.\d{1,2})?$/.test(t) ? t : null;
}

/** "5,25" ou "5.25" → "5.25". */
export function lerPercentual(s: string | null | undefined): string | null {
  if (!s) return null;
  const t = s.replace("%", "").trim().replace(",", ".");
  return /^-?\d+(\.\d{1,4})?$/.test(t) ? t : null;
}

/** "faltam 12 dias", "vence hoje", "venceu há 3 dias". */
export function descreverPrazo(dias: number, verbo: { futuro: string; hoje: string; passado: string } = { futuro: "faltam", hoje: "é hoje", passado: "passou há" }) {
  if (dias === 0) return verbo.hoje;
  const n = Math.abs(dias);
  const unidade = n === 1 ? "dia" : "dias";
  return dias > 0 ? `${verbo.futuro} ${n} ${unidade}` : `${verbo.passado} ${n} ${unidade}`;
}
