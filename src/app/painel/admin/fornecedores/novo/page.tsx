import { exigirPermissao } from "@/core/auth/sessao";
import { TituloPagina } from "@/ui/components/titulo";
import { FormularioFornecedor } from "../formulario";

export const metadata = { title: "Cadastrar fornecedor" };

export default async function NovoFornecedor() {
  await exigirPermissao("core.fornecedor.gerenciar");
  return (
    <>
      <TituloPagina titulo="Cadastrar fornecedor" />
      <FormularioFornecedor inicial={{ cnpj: "", razaoSocial: "", nomeFantasia: "", email: "", telefone: "", ativo: true }} />
    </>
  );
}
