import { exigirPermissao } from "@/core/auth/sessao";
import { TituloPagina } from "@/ui/components/titulo";
import { FormularioLocal } from "../formulario";
import { dadosAuxiliares } from "../dados";

export default async function NovoLocal({ searchParams }: PageProps<"/painel/admin/locais/novo">) {
  await exigirPermissao("core.local.gerenciar");
  const sp = await searchParams;
  const { opcoesPai, responsaveis } = await dadosAuxiliares();
  const paiId = typeof sp.pai === "string" ? sp.pai : "";
  const pai = opcoesPai.find((o) => o.id === paiId);
  const tipo = !pai ? "BLOCO" : pai.tipo === "BLOCO" ? "PAVIMENTO" : "AMBIENTE";
  return (
    <>
      <TituloPagina titulo="Novo local" />
      <FormularioLocal
        inicial={{ nome: "", codigo: "", tipo, paiId, descricao: "", responsavelId: "", ordem: 0, ativo: true }}
        opcoesPai={opcoesPai}
        responsaveis={responsaveis}
      />
    </>
  );
}
