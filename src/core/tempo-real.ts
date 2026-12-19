import { db } from "./db";

export const CANAL_PG = "ifg_eventos";

/** Evento de tempo real (vai para todos os dispositivos conectados da equipe). */
export interface EventoTempoReal {
  modulo: string;
  tipo: string; // ex.: "chamado.atualizado"
  id?: string;
  version?: number;
  por?: string | null; // id do usuário que causou
  resumo?: string;
}

/**
 * Como os navegadores recebem as mudanças:
 *  - "sse": conexão contínua; o servidor escuta o PostgreSQL (LISTEN) e repassa na hora;
 *  - "consulta": o navegador pergunta a cada poucos segundos. Usado em hospedagem sem servidor
 *    contínuo (Vercel), onde uma conexão aberta o dia todo gastaria a cota gratuita.
 */
export type ModoTempoReal = "sse" | "consulta";
export function modoTempoReal(): ModoTempoReal {
  const m = process.env.TEMPO_REAL;
  if (m === "sse" || m === "consulta") return m;
  return process.env.VERCEL ? "consulta" : "sse";
}

/**
 * Publica um evento: grava na tabela de eventos recentes (modo consulta) e
 * avisa por PostgreSQL NOTIFY as instâncias que estão escutando (modo SSE).
 */
export async function publicar(e: EventoTempoReal) {
  try {
    if (modoTempoReal() === "consulta") await db.eventoTempoReal.create({ data: { modulo: e.modulo, dados: { ...e } } });
    else await db.$executeRaw`SELECT pg_notify(${CANAL_PG}, ${JSON.stringify(e)})`;
  } catch (err) {
    console.error("[tempo-real] falha ao publicar", err);
  }
}

/** Apaga eventos de tempo real com mais de 2 dias. */
export async function limparEventosAntigos() {
  await db.eventoTempoReal.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 2 * 86_400_000) } } });
}
