import { notFound } from "next/navigation";
import { db } from "@/core/db";
import { exigirPermissao } from "@/core/auth/sessao";
import { formatarCnpj } from "@/core/cnpj";
import { TituloPagina } from "@/ui/components/titulo";
import { FormularioFornecedor } from "../formulario";

export const metadata = { title: "Editar fornecedor" };

export default async function EditarFornecedor({ params }: PageProps<"/painel/admin/fornecedores/[id]">) {
  await exigirPermissao("core.fornecedor.gerenciar");
  const f = await db.fornecedor.findUnique({ where: { id: (await params).id } });
  if (!f) notFound();
  return (
    <>
      <TituloPagina titulo={f.nomeFantasia ?? f.razaoSocial} descricao={formatarCnpj(f.cnpj)} />
      <FormularioFornecedor
        inicial={{ id: f.id, cnpj: formatarCnpj(f.cnpj), razaoSocial: f.razaoSocial, nomeFantasia: f.nomeFantasia ?? "", email: f.email ?? "", telefone: f.telefone ?? "", ativo: f.ativo }}
      />
    </>
  );
}
