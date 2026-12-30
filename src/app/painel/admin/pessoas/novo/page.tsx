import { exigirPermissao } from "@/core/auth/sessao";
import { estadoInicialSuap } from "@/core/servidores/suap-copia";
import { TituloPagina } from "@/ui/components/titulo";
import { CadastroPessoa } from "./cadastro";
import { opcoesPessoa } from "../dados";

// A primeira busca num câmpus traz a lista inteira do SUAP, em várias páginas
export const maxDuration = 60;

export default async function NovaPessoa({ searchParams }: PageProps<"/painel/admin/pessoas/novo">) {
  await exigirPermissao("core.usuario.gerenciar");
  const [{ setores, grupos }, suap, sp] = await Promise.all([opcoesPessoa(), estadoInicialSuap(), searchParams]);
  // A extensão abre a página com ?campus=SEN depois de trazer a lista
  const trazido = suap.unidades.find((u) => u.sigla === sp.campus)?.sigla;
  return (
    <>
      <TituloPagina titulo="Cadastrar pessoa" descricao="Cadastre o servidor e crie o acesso dele ao sistema." />
      <CadastroPessoa key={trazido} suap={suap} trazido={trazido} setores={setores} grupos={grupos} />
    </>
  );
}
