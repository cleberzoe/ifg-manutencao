import { exigirPermissao } from "@/core/auth/sessao";
import { formatarCnpj } from "@/core/cnpj";
import { TituloPagina } from "@/ui/components/titulo";
import { P } from "@/modules/contratos/permissoes";
import { formatarCentavos } from "@/modules/contratos/fiscalizacao/calculos";
import { configuracao } from "@/modules/contratos/fiscalizacao/servico";
import { iaDisponivel, modeloIA, usoDetalhado, usoDoMes } from "@/modules/contratos/fiscalizacao/ia/cliente";
import { mesCurto } from "@/modules/contratos/fiscalizacao/rotulos";
import { FormularioConfiguracao } from "../[id]/fiscalizacao/formularios";

export const metadata = { title: "Configurar fiscalização" };

export default async function Configuracao() {
  await exigirPermissao(P.gerenciar);
  const [cfg, uso, detalhe] = await Promise.all([configuracao(), usoDoMes(), usoDetalhado()]);
  const usd = (m: number) => `US$ ${(m / 1_000_000).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const n = (x: number) => x.toLocaleString("pt-BR");
  return (
    <>
      <TituloPagina titulo="Configurar fiscalização" descricao="Valores usados nas conferências e nos prazos de todas as notas." />
      <div className="rounded-xl border border-borda bg-superficie p-5 sm:p-6">
        <FormularioConfiguracao
          limite={formatarCentavos(cfg.limitePequenosCredores)}
          cnpjs={cfg.cnpjsTomador.map(formatarCnpj).join("\n")}
          limiteIA={cfg.iaLimiteMensal ? n(cfg.iaLimiteMensal) : ""}
          ia={iaDisponivel()}
        />
      </div>
      <section aria-labelledby="uso-ia" className="mt-6 rounded-xl border border-borda bg-superficie p-5 sm:p-6">
        <h2 id="uso-ia" className="text-lg font-semibold tracking-tight">
          Uso da IA
        </h2>
        {iaDisponivel() ? (
          <p className="mt-2">
            Ligada, com o modelo <span className="font-medium">{modeloIA()}</span>. Neste mês: {n(uso.chamadas)} {uso.chamadas === 1 ? "chamada" : "chamadas"},{" "}
            {n(uso.tokens)} tokens{uso.limite ? ` de ${n(uso.limite)}` : ""}, custo estimado de {usd(uso.custoMicroUsd)}.
          </p>
        ) : (
          <p className="mt-2">
            Desligada. Notas em XML entram sozinhas, e PDFs e fotos abrem ao lado do formulário para o fiscal digitar. Para ligar depois, veja “Ligar a leitura de notas por IA” no README.
          </p>
        )}
        {detalhe.porTarefa.length > 0 && (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-sm">
              <caption className="mb-2 text-left font-medium">Neste mês, por uso</caption>
              <thead className="text-left text-texto-suave">
                <tr>
                  <th scope="col" className="py-2 pr-3 font-medium">Uso</th>
                  <th scope="col" className="py-2 pr-3 text-right font-medium">Chamadas</th>
                  <th scope="col" className="py-2 pr-3 text-right font-medium">Sem resposta útil</th>
                  <th scope="col" className="py-2 pr-3 text-right font-medium">Tokens</th>
                  <th scope="col" className="py-2 text-right font-medium">Custo estimado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-borda">
                {detalhe.porTarefa.map((t) => (
                  <tr key={t.tarefa}>
                    <th scope="row" className="py-2 pr-3 text-left font-normal">{t.rotulo}</th>
                    <td className="py-2 pr-3 text-right tabular-nums">{n(t.chamadas)}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{n(t.falhas)}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{n(t.tokens)}</td>
                    <td className="py-2 text-right tabular-nums">{usd(t.custoMicroUsd)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {detalhe.porMes.length > 0 && (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-sm">
              <caption className="mb-2 text-left font-medium">Últimos meses</caption>
              <thead className="text-left text-texto-suave">
                <tr>
                  <th scope="col" className="py-2 pr-3 font-medium">Mês</th>
                  <th scope="col" className="py-2 pr-3 text-right font-medium">Chamadas</th>
                  <th scope="col" className="py-2 pr-3 text-right font-medium">Tokens</th>
                  <th scope="col" className="py-2 text-right font-medium">Custo estimado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-borda">
                {detalhe.porMes.map((m) => (
                  <tr key={m.mes}>
                    <th scope="row" className="py-2 pr-3 text-left font-normal tabular-nums">{mesCurto(m.mes)}</th>
                    <td className="py-2 pr-3 text-right tabular-nums">{n(m.chamadas)}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{n(m.tokens)}</td>
                    <td className="py-2 text-right tabular-nums">{usd(m.custoMicroUsd)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
