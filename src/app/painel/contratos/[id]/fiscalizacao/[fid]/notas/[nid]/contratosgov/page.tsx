import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { db } from "@/core/db";
import { TituloPagina } from "@/ui/components/titulo";
import { Aviso } from "@/ui/components/aviso";
import { exigirFiscalizacao } from "@/modules/contratos/fiscalizacao/acesso";
import { mesPorExtenso } from "@/modules/contratos/fiscalizacao/rotulos";
import { formatarDia, hoje, paraInput } from "@/modules/contratos/datas";
import { guiaDaNota, resumoEmTexto } from "@/modules/contratos/fiscalizacao/guia/servico";
import { FormularioLancamento } from "../../../../formularios";
import { BotaoCopiar, CopiarTudo } from "../../../../guia";

export const metadata = { title: "Lançar no Contratos.gov.br" };

export default async function PaginaGuia({ params }: PageProps<"/painel/contratos/[id]/fiscalizacao/[fid]/notas/[nid]/contratosgov">) {
  const { id, fid, nid } = await params;
  const acesso = await exigirFiscalizacao(id, "ver");
  const n = await db.notaFiscal.findFirst({
    where: { id: nid, fiscalizacaoId: fid, fiscalizacao: { contratoId: id } },
    select: { id: true, numero: true, status: true, lancadaContratosGov: true, fiscalizacao: { select: { competencia: true, status: true, contrato: { select: { numero: true } } } } },
  });
  if (!n) notFound();
  const base = `/painel/contratos/${id}/fiscalizacao/${fid}`;
  const migalhas = (
    <p className="mb-2 text-sm">
      <Link href={`/painel/contratos/${id}`}>Contrato {n.fiscalizacao.contrato.numero}</Link> /{" "}
      <Link href={base}>Fiscalização de {mesPorExtenso(n.fiscalizacao.competencia)}</Link> / <Link href={`${base}/notas/${n.id}`}>Nota nº {n.numero}</Link>
    </p>
  );
  if (n.status !== "CONFIRMADA")
    return (
      <>
        {migalhas}
        <TituloPagina titulo="Lançar no Contratos.gov.br" />
        <Aviso tipo="alerta">Confira e confirme a nota antes de lançar no Contratos.gov.br.</Aviso>
      </>
    );
  const g = await guiaDaNota(n.id);
  if (!g) return <Aviso tipo="alerta">O guia ainda não foi cadastrado. Peça à gestão de contratos.</Aviso>;
  const { guia, abas } = g;

  return (
    <>
      {migalhas}
      <TituloPagina
        titulo={`Lançar a nota nº ${n.numero} no Contratos.gov.br`}
        descricao={`Deixe esta página aberta ao lado do Contratos.gov.br e siga aba por aba. Guia versão ${guia.versao}, conferido em ${formatarDia(guia.conferidoEm)}.`}
      />
      <div className="flex flex-col gap-6">
        {n.lancadaContratosGov && <Aviso tipo="sucesso">Nota lançada em {formatarDia(n.lancadaContratosGov)}.</Aviso>}

        <section aria-labelledby="acesso" className="rounded-xl border border-borda bg-superficie p-5 sm:p-6">
          <h2 id="acesso" className="text-lg font-semibold tracking-tight">
            Como chegar ao Instrumento de cobrança
          </h2>
          <ol className="mt-3 list-decimal space-y-1 pl-5">
            {guia.acesso.split("\n").filter(Boolean).map((l, i) => (
              <li key={i}>{l}</li>
            ))}
          </ol>
          {guia.caminhoEmpenho && <p className="mt-3 text-sm text-texto-suave">{guia.caminhoEmpenho}</p>}
          <p className="mt-3">
            <a href={guia.linkManual} target="_blank" rel="noopener" className="inline-flex items-center gap-1">
              Manual oficial do Contratos.gov.br <ExternalLink aria-hidden className="size-4" />
              <span className="sr-only"> (abre em nova aba)</span>
            </a>
          </p>
        </section>

        {guia.alertas.length > 0 && (
          <Aviso tipo="alerta" titulo="Antes de começar">
            <ul className="list-disc space-y-1 pl-5">
              {guia.alertas.map((a, i) => (
                <li key={i}>{a}</li>
              ))}
            </ul>
          </Aviso>
        )}

        <nav aria-label="Abas do Instrumento de cobrança" className="flex flex-wrap gap-2">
          {abas.map((a) => (
            <a key={a.numero} href={`#aba-${a.numero}`} className="rounded-full border border-borda px-3 py-1.5 text-sm no-underline hover:bg-bg-sutil">
              {a.numero}. {a.nome}
            </a>
          ))}
        </nav>

        {abas.map((a) => (
          <section key={a.numero} id={`aba-${a.numero}`} aria-labelledby={`titulo-aba-${a.numero}`} className="scroll-mt-4 rounded-xl border border-borda bg-superficie p-5 sm:p-6">
            <h2 id={`titulo-aba-${a.numero}`} className="text-lg font-semibold tracking-tight">
              Aba {a.numero}: {a.nome}
            </h2>
            <dl className="mt-3 divide-y divide-borda">
              {a.campos.map((c, i) => (
                <div key={i} className="grid gap-2 py-3 sm:grid-cols-[14rem_1fr]">
                  <dt className="font-medium">{c.rotulo}</dt>
                  <dd className="flex flex-col gap-2">
                    {c.valor.valor !== null && (
                      <span className="flex flex-wrap items-center gap-3">
                        <span className="rounded-md bg-bg-sutil px-2 py-1 font-medium tabular-nums">{c.valor.valor}</span>
                        <BotaoCopiar valor={c.valor.valor} rotulo={c.rotulo} />
                      </span>
                    )}
                    {c.valor.linhas?.map((l, j) => (
                      <span key={j} className="flex flex-wrap items-center gap-3">
                        <span className="text-sm text-texto-suave">{l.rotulo}:</span>
                        <span className="rounded-md bg-bg-sutil px-2 py-1 font-medium tabular-nums">{l.valor}</span>
                        <BotaoCopiar valor={l.valor} rotulo={`${c.rotulo}, ${l.rotulo}`} />
                      </span>
                    ))}
                    {c.valor.nota && <span className="text-sm">{c.valor.nota}</span>}
                    {c.ajuda && <span className="text-sm text-texto-suave">{c.ajuda}</span>}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}

        <section aria-labelledby="fim" className="rounded-xl border border-borda bg-superficie p-5 sm:p-6">
          <h2 id="fim" className="text-lg font-semibold tracking-tight">
            Conferência e lançamento
          </h2>
          <p className="mt-1 mb-4 text-sm text-texto-suave">“Copiar tudo” gera um resumo em texto para conferir ou colar em Informações complementares.</p>
          <CopiarTudo texto={resumoEmTexto(abas)} />
          {acesso.editar && (
            <div className="mt-5 border-t border-borda pt-5">
              <FormularioLancamento notaId={n.id} hoje={paraInput(n.lancadaContratosGov ?? hoje())} />
            </div>
          )}
        </section>
      </div>
    </>
  );
}
