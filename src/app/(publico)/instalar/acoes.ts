"use server";

import { timingSafeEqual } from "node:crypto";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/core/db";
import { auditar } from "@/core/auditoria";
import { errosDoZod, formParaObjeto, type EstadoForm } from "@/core/acoes";
import { gerarHashSenha, validarForcaSenha } from "@/core/auth/senha";
import { sincronizarPapeis } from "@/core/modules/registro";

/** A instalação só fica disponível enquanto não existe nenhuma conta. */
export async function instalacaoAberta() {
  return (await db.usuario.count()) === 0;
}

function codigoConfere(codigo: string) {
  const esperado = process.env.CRON_SECRET ?? "";
  if (!esperado) return false;
  const a = Buffer.from(codigo);
  const b = Buffer.from(esperado);
  return a.length === b.length && timingSafeEqual(a, b);
}

const schema = z
  .object({
    codigo: z.string().min(1, "Informe o código de instalação."),
    nome: z.string().trim().min(3, "Informe seu nome completo."),
    email: z.email("E-mail inválido.").transform((v) => v.toLowerCase()),
    senha: z.string().superRefine((v, ctx) => {
      const erro = validarForcaSenha(v);
      if (erro) ctx.addIssue({ code: "custom", message: erro });
    }),
    confirmacao: z.string(),
  })
  .refine((d) => d.senha === d.confirmacao, { path: ["confirmacao"], message: "As senhas não são iguais." });

export async function instalarAcao(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  if (!(await instalacaoAberta())) return { erro: "O sistema já foi instalado. Entre com a sua conta." };
  const d = schema.safeParse(formParaObjeto(form));
  if (!d.success) return { erros: errosDoZod(d.error) };
  if (!codigoConfere(d.data.codigo)) return { erros: { codigo: "Código de instalação errado. É o valor que você colocou em CRON_SECRET na Vercel." } };

  await sincronizarPapeis();
  const papeis = await db.papel.findMany({ where: { codigo: { in: ["core:admin", "manutencao:gestor"] } } });
  const u = await db.$transaction(async (tx) => {
    if ((await tx.usuario.count()) > 0) throw new Error("já instalado");
    const servidor = await tx.servidor.create({ data: { nome: d.data.nome, email: d.data.email } });
    const usuario = await tx.usuario.create({
      data: { nome: d.data.nome, email: d.data.email, servidorId: servidor.id, senhaHash: await gerarHashSenha(d.data.senha), trocarSenha: false },
    });
    await tx.permissaoModulo.createMany({ data: papeis.map((p) => ({ usuarioId: usuario.id, papelId: p.id, modulo: p.modulo })) });
    return usuario;
  });
  await auditar({ usuarioId: u.id, acao: "instalar", entidade: "core.usuario", entidadeId: u.id });
  redirect("/entrar?instalado=1");
}
