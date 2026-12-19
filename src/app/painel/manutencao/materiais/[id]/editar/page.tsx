import { forbidden, notFound } from "next/navigation";
import { db } from "@/core/db";
import { exigirPermissao } from "@/core/auth/sessao";
import { TituloPagina } from "@/ui/components/titulo";
import { P } from "@/modules/manutencao/permissoes";
import { podeEditarItens } from "@/modules/manutencao/materiais";
import { FormularioMaterial } from "@/modules/manutencao/ui/formulario-material";
import { locaisParaMaterial } from "@/modules/manutencao/servicos/opcoes-material";

export default async function Editar({ params }: PageProps<"/painel/manutencao/materiais/[id]/editar">) {
  const u = await exigirPermissao(P.materialSolicitar);
  const { id } = await params;
  const s = await db.solicitacaoMaterial.findUnique({ where: { id }, include: { itens: { orderBy: { ordem: "asc" } } } });
  if (!s) notFound();
  if (!podeEditarItens(s.status, s.solicitanteId === u.id)) forbidden();
  const chamado = s.chamadoId ? await db.chamado.findUnique({ where: { id: s.chamadoId }, select: { id: true, protocolo: true } }) : null;
  return (
    <>
      <TituloPagina titulo="Editar rascunho" />
      <FormularioMaterial
        locais={await locaisParaMaterial()}
        chamado={chamado}
        inicial={{
          id: s.id,
          justificativa: s.justificativa,
          localId: s.localId ?? "",
          chamadoId: s.chamadoId ?? "",
          urgencia: s.urgencia,
          links: s.links.join("\n"),
          itens: s.itens.map((i) => ({ descricao: i.descricao, quantidade: String(i.quantidade).replace(".", ","), unidade: i.unidade, valor: i.valorEstimado ? String(i.valorEstimado).replace(".", ",") : "", catmat: i.codigoCatmat ?? "", natureza: i.naturezaDespesa ?? "" })),
        }}
      />
    </>
  );
}
