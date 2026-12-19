/** Datas no fuso de Brasília (UTC−3, sem horário de verão desde 2019). */
const OFFSET = 3 * 3_600_000;

/** "Meia-noite" de Brasília do dia que contém a data, como instante UTC. */
export function inicioDoDia(d: Date): Date {
  const local = new Date(d.getTime() - OFFSET);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) + OFFSET);
}
export const somarDias = (d: Date, n: number) => new Date(d.getTime() + n * 86_400_000);
/** Segunda-feira da semana. */
export function inicioDaSemana(d: Date): Date {
  const dia = inicioDoDia(d);
  const dow = new Date(dia.getTime() - OFFSET).getUTCDay(); // 0 = domingo
  return somarDias(dia, -((dow + 6) % 7));
}
export function inicioDoMes(d: Date): Date {
  const local = new Date(d.getTime() - OFFSET);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1) + OFFSET);
}
export function somarMeses(d: Date, n: number): Date {
  const local = new Date(d.getTime() - OFFSET);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth() + n, 1) + OFFSET);
}
/** "2027-03-15" a partir do dia em Brasília. */
export const chaveDia = (d: Date) => new Date(d.getTime() - OFFSET).toISOString().slice(0, 10);
export const deChaveDia = (s: string) => new Date(`${s}T00:00:00-03:00`);
export const mesmoMes = (a: Date, b: Date) => chaveDia(a).slice(0, 7) === chaveDia(b).slice(0, 7);

const tz = { timeZone: "America/Sao_Paulo" } as const;
export const fmt = {
  hora: new Intl.DateTimeFormat("pt-BR", { ...tz, hour: "2-digit", minute: "2-digit" }),
  diaSemana: new Intl.DateTimeFormat("pt-BR", { ...tz, weekday: "short", day: "2-digit" }),
  diaLongo: new Intl.DateTimeFormat("pt-BR", { ...tz, weekday: "long", day: "numeric", month: "long" }),
  mesAno: new Intl.DateTimeFormat("pt-BR", { ...tz, month: "long", year: "numeric" }),
  dia: new Intl.DateTimeFormat("pt-BR", { ...tz, day: "numeric" }),
};
