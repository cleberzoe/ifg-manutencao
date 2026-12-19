import { exigirPermissao } from "@/core/auth/sessao";
import { TituloPagina } from "@/ui/components/titulo";
import { FormularioPessoa } from "../formulario";
import { opcoesPessoa } from "../dados";

export default async function NovaPessoa() {
  await exigirPermissao("core.usuario.gerenciar");
  const { setores, grupos } = await opcoesPessoa();
  return (
    <>
      <TituloPagina titulo="Cadastrar pessoa" descricao="Cadastre o servidor e crie o acesso dele ao sistema." />
      <FormularioPessoa
        inicial={{ nome: "", email: "", siape: "", setorId: "", cargo: "", ativo: true, papeis: [] }}
        setores={setores}
        grupos={grupos}
      />
    </>
  );
}
