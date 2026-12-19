import { notFound } from "next/navigation";
import { db } from "@/core/db";
import { exigirPermissao } from "@/core/auth/sessao";
import { TituloPagina } from "@/ui/components/titulo";
import { FormularioLocal } from "../formulario";
import { dadosAuxiliares } from "../dados";

export default async function EditarLocal({ params }: PageProps<"/painel/admin/locais/[id]">) {
  await exigirPermissao("core.local.gerenciar");
  const { id } = await params;
  const l = await db.local.findUnique({ where: { id } });
  if (!l) notFound();
  const { opcoesPai, responsaveis } = await dadosAuxiliares(l.id);
  return (
    <>
      <TituloPagina titulo={`Editar: ${l.nome}`} />
      <FormularioLocal
        inicial={{
          id: l.id,
          nome: l.nome,
          codigo: l.codigo,
          tipo: l.tipo,
          paiId: l.paiId ?? "",
          descricao: l.descricao ?? "",
          responsavelId: l.responsavelId ?? "",
          ordem: l.ordem,
          ativo: l.ativo,
        }}
        opcoesPai={opcoesPai}
        responsaveis={responsaveis}
      />
    </>
  );
}
