import { db } from "@/core/db";
import { exigirPermissao } from "@/core/auth/sessao";
import { TituloPagina } from "@/ui/components/titulo";
import { P } from "@/modules/manutencao/permissoes";
import { FormularioMaterial } from "@/modules/manutencao/ui/formulario-material";
import { locaisParaMaterial } from "@/modules/manutencao/servicos/opcoes-material";

export const metadata = { title: "Solicitar material" };

export default async function Nova({ searchParams }: PageProps<"/painel/manutencao/materiais/nova">) {
  await exigirPermissao(P.materialSolicitar);
  const sp = await searchParams;
  const chamado = typeof sp.chamado === "string" ? await db.chamado.findUnique({ where: { id: sp.chamado }, include: { categoria: true } }) : null;
  return (
    <>
      <TituloPagina titulo="Solicitar material" descricao="Descreva o que precisa ser comprado. A Gerência de Administração analisa e responde aqui." />
      <FormularioMaterial
        locais={await locaisParaMaterial()}
        chamado={chamado && { id: chamado.id, protocolo: chamado.protocolo }}
        inicial={{
          justificativa: chamado ? `Material para o chamado ${chamado.protocolo} (${chamado.categoria.nome}): ${chamado.descricao ?? ""}`.trim() : "",
          localId: chamado?.localId ?? "",
          chamadoId: chamado?.id ?? "",
          urgencia: chamado?.prioridade === "URGENTE" ? "URGENTE" : chamado?.prioridade === "ALTA" ? "ALTA" : "NORMAL",
          links: "",
          itens: [],
        }}
      />
    </>
  );
}
