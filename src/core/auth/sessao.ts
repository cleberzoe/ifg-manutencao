import { cache } from "react";
import { forbidden, redirect } from "next/navigation";
import { db } from "@/core/db";
import { auth } from "./config";
import { modulosAtivos, todosOsModulos } from "@/core/modules/registro";
import { temPermissao, papeisBloqueadosPorNivel, type PapelEfetivo, type SujeitoRbac } from "./rbac";

export interface UsuarioAtual extends SujeitoRbac {
  id: string;
  nome: string;
  email: string | null;
  servidorId: string | null;
  trocarSenha: boolean;
  pode: (permissao: string) => boolean;
  papeisBloqueados: PapelEfetivo[];
}

/** Usuário logado com papéis e permissões (uma consulta por requisição). */
export const usuarioAtual = cache(async (): Promise<UsuarioAtual | null> => {
  const sessao = await auth();
  const id = sessao?.user?.id;
  if (!id) return null;
  const u = await db.usuario.findUnique({
    where: { id },
    include: { papeis: { include: { papel: true } } },
  });
  if (!u || !u.ativo) return null;

  const papeis: PapelEfetivo[] = u.papeis.map(({ papel }) => ({
    codigo: papel.codigo,
    modulo: papel.modulo,
    permissoes: papel.permissoes,
    nivelMinimo: papel.nivelMinimo,
  }));
  // Papéis concedidos automaticamente a todo servidor cadastrado
  if (u.servidorId) {
    for (const m of todosOsModulos()) {
      for (const p of m.papeis.filter((x) => x.padraoServidor)) {
        papeis.push({ codigo: `${m.id}:${p.codigo}`, modulo: m.id, permissoes: p.permissoes, nivelMinimo: p.nivelMinimo ?? "BRONZE" });
      }
    }
  }
  const sujeito: SujeitoRbac = { nivel: u.nivelConfiabilidade, papeis, modulosAtivos: await modulosAtivos() };
  return {
    ...sujeito,
    id: u.id,
    nome: u.nome,
    email: u.email,
    servidorId: u.servidorId,
    trocarSenha: u.trocarSenha,
    pode: (p) => temPermissao(sujeito, p),
    papeisBloqueados: papeisBloqueadosPorNivel(sujeito),
  };
});

export async function exigirUsuario(destino = "/painel"): Promise<UsuarioAtual> {
  const u = await usuarioAtual();
  if (!u) redirect(`/entrar?voltar=${encodeURIComponent(destino)}`);
  return u;
}

export async function exigirPermissao(permissao: string): Promise<UsuarioAtual> {
  const u = await exigirUsuario();
  if (!u.pode(permissao)) forbidden();
  return u;
}
