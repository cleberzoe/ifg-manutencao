import { exigirPermissao } from "@/core/auth/sessao";
import { TituloPagina } from "@/ui/components/titulo";
import { FormularioImportar } from "./formulario";

export default async function Importar() {
  await exigirPermissao("core.usuario.gerenciar");
  return (
    <>
      <TituloPagina
        titulo="Importar servidores (opcional)"
        descricao="Para cadastrar muitas pessoas de uma vez. A importação não cria acessos: depois, abra o cadastro de quem vai usar o sistema e salve com o e-mail."
      />
      <div className="mb-6 max-w-prose text-sm">
        <p className="font-semibold">Formato esperado (primeira linha com os nomes das colunas):</p>
        <pre className="mt-2 overflow-x-auto rounded-md bg-bg-sutil p-3">nome;siape;email;setor;cargo;cpf{"\n"}Maria da Silva;1234567;maria@ifg.edu.br;GEAD;Assistente em Administração;</pre>
        <p className="mt-2 text-texto-suave">O CPF é opcional. Ele é guardado protegido e só aparece mascarado.</p>
      </div>
      <FormularioImportar />
    </>
  );
}
