import { exigirPermissao } from "@/core/auth/sessao";
import { formatarCnpj } from "@/core/cnpj";
import { TituloPagina } from "@/ui/components/titulo";
import { P } from "@/modules/contratos/permissoes";
import { formatarCentavos } from "@/modules/contratos/fiscalizacao/calculos";
import { configuracao } from "@/modules/contratos/fiscalizacao/servico";
import { iaDisponivel, modeloIA, usoDoMes } from "@/modules/contratos/fiscalizacao/ia/cliente";
import { FormularioConfiguracao } from "../[id]/fiscalizacao/formularios";

export const metadata = { title: "Configurar fiscalização" };

export default async function Configuracao() {
  await exigirPermissao(P.gerenciar);
  const [cfg, uso] = await Promise.all([configuracao(), usoDoMes()]);
  const n = (x: number) => x.toLocaleString("pt-BR");
  return (
    <>
      <TituloPagina titulo="Configurar fiscalização" descricao="Valores usados nas conferências e nos prazos de todas as notas." />
      <div className="rounded-xl border border-borda bg-superficie p-5 sm:p-6">
        <FormularioConfiguracao
          limite={formatarCentavos(cfg.limitePequenosCredores)}
          cnpjs={cfg.cnpjsTomador.map(formatarCnpj).join("\n")}
          limiteIA={cfg.iaLimiteMensal ? n(cfg.iaLimiteMensal) : ""}
        />
      </div>
      <section aria-labelledby="uso-ia" className="mt-6 rounded-xl border border-borda bg-superficie p-5 sm:p-6">
        <h2 id="uso-ia" className="text-lg font-semibold tracking-tight">
          Leitura de notas com IA
        </h2>
        {iaDisponivel() ? (
          <p className="mt-2">
            Ligada, com o modelo <span className="font-medium">{modeloIA()}</span>. Neste mês: {n(uso.chamadas)} {uso.chamadas === 1 ? "leitura" : "leituras"},{" "}
            {n(uso.tokens)} tokens{uso.limite ? ` de ${n(uso.limite)}` : ""}, custo estimado de US$ {(uso.custoMicroUsd / 1_000_000).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}.
          </p>
        ) : (
          <p className="mt-2">
            Desligada. Sem a variável <code>ANTHROPIC_API_KEY</code>, os fiscais digitam os campos ao lado do PDF. Veja no README como configurar.
          </p>
        )}
      </section>
    </>
  );
}
