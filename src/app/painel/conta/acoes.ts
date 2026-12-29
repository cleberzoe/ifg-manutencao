"use server";

import { z } from "zod";
import { db } from "@/core/db";
import { exigirUsuario } from "@/core/auth/sessao";
import { conferirSenha, gerarHashSenha, validarForcaSenha } from "@/core/auth/senha";
import { cancelarRedefinicoes } from "@/core/auth/redefinicao";
import { auditar } from "@/core/auditoria";
import type { EstadoForm } from "@/core/acoes";

const schema = z
  .object({ atual: z.string(), nova: z.string(), confirmacao: z.string() })
  .refine((d) => d.nova === d.confirmacao, { path: ["confirmacao"], message: "As duas senhas novas não são iguais." });

export async function trocarSenha(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const u = await exigirUsuario();
  const d = schema.safeParse(Object.fromEntries(form));
  if (!d.success) return { erros: { confirmacao: d.error.issues[0]?.message ?? "Confira os campos." } };
  const fraca = validarForcaSenha(d.data.nova);
  if (fraca) return { erros: { nova: fraca } };
  const conta = await db.usuario.findUniqueOrThrow({ where: { id: u.id } });
  if (conta.senhaHash && !(await conferirSenha(d.data.atual, conta.senhaHash))) {
    return { erros: { atual: "A senha atual não confere." } };
  }
  await db.usuario.update({
    where: { id: u.id },
    data: { senhaHash: await gerarHashSenha(d.data.nova), trocarSenha: false },
  });
  await cancelarRedefinicoes(u.id);
  await auditar({ usuarioId: u.id, acao: "trocar-senha", entidade: "core.usuario", entidadeId: u.id });
  return { ok: true, mensagem: "Senha alterada. Use a nova senha no próximo acesso." };
}
