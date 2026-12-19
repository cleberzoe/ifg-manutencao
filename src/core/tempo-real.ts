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
 * Publica um evento via PostgreSQL NOTIFY. Todas as instâncias do app que
 * estão escutando (LISTEN) repassam para os navegadores por SSE.
 */
export async function publicar(e: EventoTempoReal) {
  try {
    await db.$executeRaw`SELECT pg_notify(${CANAL_PG}, ${JSON.stringify(e)})`;
  } catch (err) {
    console.error("[tempo-real] falha ao publicar", err);
  }
}
