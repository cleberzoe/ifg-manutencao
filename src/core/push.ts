import * as webpush from "web-push";
import { db } from "./db";
import type { NovaNotificacao } from "./notificacoes";

let configurado: boolean | undefined;
function configurar() {
  if (configurado !== undefined) return configurado;
  const pub = process.env.VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  configurado = Boolean(pub && priv);
  if (configurado) webpush.setVapidDetails(process.env.VAPID_SUBJECT ?? `${process.env.APP_URL ?? "https://localhost"}`, pub!, priv!);
  return configurado;
}

export const pushDisponivel = () => configurar();

/** Envia Web Push para todos os dispositivos inscritos dos usuários. Remove inscrições expiradas. */
export async function enviarPush(usuarioIds: string[], n: NovaNotificacao) {
  if (!configurar() || !usuarioIds.length) return;
  const inscricoes = await db.pushInscricao.findMany({ where: { usuarioId: { in: usuarioIds } } });
  await Promise.all(
    inscricoes.map(async (i) => {
      try {
        await webpush.sendNotification({ endpoint: i.endpoint, keys: { p256dh: i.p256dh, auth: i.auth } }, JSON.stringify(n), { TTL: 3600 });
      } catch (e) {
        const status = (e as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) await db.pushInscricao.delete({ where: { id: i.id } }).catch(() => {});
      }
    }),
  );
}
