import { exigirPermissao } from "@/core/auth/sessao";
import { formatarCnpj } from "@/core/cnpj";
import { TituloPagina } from "@/ui/components/titulo";
import { P } from "@/modules/contratos/permissoes";
import { formatarCentavos } from "@/modules/contratos/fiscalizacao/calculos";
import { configuracao } from "@/modules/contratos/fiscalizacao/servico";
import { FormularioConfiguracao } from "../[id]/fiscalizacao/formularios";

export const metadata = { title: "Configurar fiscalização" };

export default async function Configuracao() {
  await exigirPermissao(P.gerenciar);
  const cfg = await configuracao();
  return (
    <>
      <TituloPagina titulo="Configurar fiscalização" descricao="Valores usados nas conferências e nos prazos de todas as notas." />
      <div className="rounded-xl border border-borda bg-superficie p-5 sm:p-6">
        <FormularioConfiguracao limite={formatarCentavos(cfg.limitePequenosCredores)} cnpjs={cfg.cnpjsTomador.map(formatarCnpj).join("\n")} />
      </div>
    </>
  );
}
