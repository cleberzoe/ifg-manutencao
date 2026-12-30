import { exigirPermissao } from "@/core/auth/sessao";
import { estadoInicialSuap } from "@/core/servidores/suap-copia";
import { TituloPagina } from "@/ui/components/titulo";
import { CadastroPessoa } from "./cadastro";
import { opcoesPessoa } from "../dados";

// A primeira busca num câmpus traz a lista inteira do SUAP, em várias páginas
export const maxDuration = 60;

export default async function NovaPessoa() {
  await exigirPermissao("core.usuario.gerenciar");
  const [{ setores, grupos }, suap] = await Promise.all([opcoesPessoa(), estadoInicialSuap()]);
  return (
    <>
      <TituloPagina titulo="Cadastrar pessoa" descricao="Cadastre o servidor e crie o acesso dele ao sistema." />
      <CadastroPessoa suap={suap} setores={setores} grupos={grupos} />
    </>
  );
}
