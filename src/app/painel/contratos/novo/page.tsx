import { exigirPermissao } from "@/core/auth/sessao";
import { TituloPagina } from "@/ui/components/titulo";
import { P } from "@/modules/contratos/permissoes";
import { FormularioContrato } from "../formulario";
import { opcoesFornecedores } from "../dados";

export const metadata = { title: "Novo contrato" };

export default async function NovoContrato() {
  await exigirPermissao(P.gerenciar);
  return (
    <>
      <TituloPagina titulo="Novo contrato" descricao="Depois de salvar, designe o gestor e os fiscais na página do contrato." />
      <FormularioContrato
        fornecedores={await opcoesFornecedores()}
        inicial={{
          numero: "",
          tipo: "",
          objeto: "",
          fornecedorId: "",
          processo: "",
          valorGlobal: "",
          valorMensal: "",
          assinadoEm: "",
          vigenciaInicio: "",
          vigenciaFim: "",
          prorrogavel: true,
          vigenciaMaxima: "",
          dataBase: "",
          indiceReajuste: "",
          situacao: "VIGENTE",
          tipoLista: "",
          prazoPagamentoDias: "",
          observacoes: "",
        }}
      />
    </>
  );
}
