import { db } from "@/core/db";

export async function opcoesFornecedores() {
  const f = await db.fornecedor.findMany({ where: { ativo: true }, orderBy: { razaoSocial: "asc" }, select: { id: true, razaoSocial: true, nomeFantasia: true } });
  return f.map((x) => ({ id: x.id, nome: x.nomeFantasia ? `${x.nomeFantasia} (${x.razaoSocial})` : x.razaoSocial }));
}
