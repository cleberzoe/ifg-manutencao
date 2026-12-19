import { db } from "@/core/db";
import { notificar } from "@/core/notificacoes";
import { P } from "../permissoes";

/** Usuários que têm um papel com a permissão pedida no módulo de Manutenções. */
export async function usuariosComPermissao(permissao: string): Promise<string[]> {
  const papeis = await db.papel.findMany({ where: { modulo: "manutencao" } });
  const alvo = papeis.filter((p) => p.permissoes.some((x) => x === permissao || x === "*" || (x.endsWith(".*") && permissao.startsWith(x.slice(0, -1)))));
  const atrib = await db.permissaoModulo.findMany({
    where: { papelId: { in: alvo.map((p) => p.id) }, usuario: { ativo: true } },
    select: { usuarioId: true },
  });
  return [...new Set(atrib.map((a) => a.usuarioId))];
}

/** Avisa quem faz a triagem (gestores) sobre um chamado novo ou reaberto. */
export async function notificarEquipe(n: { titulo: string; corpo?: string; link?: string; urgente?: boolean }) {
  const ids = await usuariosComPermissao(P.chamadoTriar);
  // Urgências vão também para os técnicos
  if (n.urgente) ids.push(...(await usuariosComPermissao(P.chamadoAtualizar)));
  await notificar([...new Set(ids)], n);
}
