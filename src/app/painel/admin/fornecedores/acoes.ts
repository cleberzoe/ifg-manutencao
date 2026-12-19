"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/core/db";
import { auditar } from "@/core/auditoria";
import { exigirPermissao } from "@/core/auth/sessao";
import { errosDoZod, formParaObjeto, type EstadoForm } from "@/core/acoes";
import { cnpjValido, soDigitos } from "@/core/cnpj";

const opcional = z.preprocess((v) => (v === "" ? null : v), z.string().trim().nullable());
const schema = z.object({
  id: z.string().optional(),
  cnpj: z.string().refine(cnpjValido, "CNPJ inválido. Confira os 14 números.").transform(soDigitos),
  razaoSocial: z.string().trim().min(3, "Informe a razão social."),
  nomeFantasia: opcional,
  email: z.preprocess((v) => (v === "" ? null : v), z.email("E-mail inválido.").nullable()),
  telefone: opcional,
  ativo: z.boolean(),
});

export async function salvarFornecedorAcao(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const u = await exigirPermissao("core.fornecedor.gerenciar");
  const d = schema.safeParse({ ...formParaObjeto(form), ativo: form.get("ativo") === "on" });
  if (!d.success) return { erros: errosDoZod(d.error) };
  const { id, ...dados } = d.data;
  const outro = await db.fornecedor.findUnique({ where: { cnpj: dados.cnpj } });
  if (outro && outro.id !== id) return { erros: { cnpj: `Este CNPJ já está cadastrado (${outro.nomeFantasia ?? outro.razaoSocial}).` } };
  const f = id ? await db.fornecedor.update({ where: { id }, data: dados }) : await db.fornecedor.create({ data: { ...dados, createdById: u.id } });
  await auditar({ usuarioId: u.id, acao: id ? "editar" : "criar", entidade: "core.fornecedor", entidadeId: f.id, dados: { cnpj: f.cnpj, ativo: f.ativo } });
  revalidatePath("/painel/admin/fornecedores");
  redirect("/painel/admin/fornecedores?salvo=1");
}
