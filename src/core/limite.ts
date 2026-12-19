import { createHmac } from "node:crypto";

/** Hash do IP (não guardamos o IP em claro). Troca a cada dia. */
export function hashIp(ip: string | null, dia = new Date().toISOString().slice(0, 10)): string | null {
  if (!ip) return null;
  return createHmac("sha256", `${process.env.AUTH_SECRET ?? ""}:${dia}`).update(ip).digest("hex").slice(0, 32);
}

export interface Limites {
  /** Envios a partir dos quais pedimos a verificação (captcha). */
  suspeita: number;
  /** Envios a partir dos quais bloqueamos. */
  bloqueio: number;
}

export const LIMITES_AVISO: Limites = { suspeita: 3, bloqueio: 10 };

export type DecisaoLimite = "livre" | "verificar" | "bloquear";

/** Decide com base em quantos envios o mesmo IP fez na última hora. */
export function decidirLimite(enviosUltimaHora: number, l: Limites = LIMITES_AVISO): DecisaoLimite {
  if (enviosUltimaHora >= l.bloqueio) return "bloquear";
  if (enviosUltimaHora >= l.suspeita) return "verificar";
  return "livre";
}
