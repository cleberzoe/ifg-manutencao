import { db } from "./db";
import { enviarPush } from "./push";

export interface NovaNotificacao {
  titulo: string;
  corpo?: string;
  link?: string;
}

/** Cria notificações no sistema e envia Web Push para os dispositivos inscritos. */
export async function notificar(usuarioIds: string[], n: NovaNotificacao) {
  if (usuarioIds.length === 0) return;
  await db.notificacao.createMany({
    data: usuarioIds.map((usuarioId) => ({ usuarioId, titulo: n.titulo, corpo: n.corpo ?? null, link: n.link ?? null })),
  });
  await enviarPush(usuarioIds, n).catch((e) => console.error("[push]", e));
}
