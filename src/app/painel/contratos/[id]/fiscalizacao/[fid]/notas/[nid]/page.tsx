import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, ChevronDown, Pencil, Scissors, Sparkles, XCircle } from "lucide-react";
import type { ReactNode } from "react";
import { db } from "@/core/db";
import { formatarCnpj } from "@/core/cnpj";
import { BotaoLink } from "@/ui/components/botao";
import { TituloPagina } from "@/ui/components/titulo";
import { Aviso } from "@/ui/components/aviso";
import { cn } from "@/core/util";
import { exigirFiscalizacao } from "@/modules/contratos/fiscalizacao/acesso";
import { centavosDeTexto, formatarReais, totaisDaNota } from "@/modules/contratos/fiscalizacao/calculos";
import { prazosPagamento } from "@/modules/contratos/fiscalizacao/prazos";
import { configuracao, divergenciasDaNota } from "@/modules/contratos/fiscalizacao/servico";
import { ROTULO_INSTRUMENTO, ROTULO_ORIGEM, ROTULO_RETENCAO, ROTULO_STATUS_NOTA, mesCurto, mesPorExtenso } from "@/modules/contratos/fiscalizacao/rotulos";
import { formatarDia, hoje, paraInput } from "@/modules/contratos/datas";
import { BotaoConfirmarNota, FormularioGlosa, FormularioLancamento } from "../../../formularios";
import { excluirNotaAcao, removerGlosaAcao } from "../../../../../acoes-fiscalizacao";
import { VisualizadorArquivo } from "../../../visualizador";

export const metadata = { title: "Nota fiscal" };

const ROTULO_CONFIANCA: Record<string, string> = {
  media: "média",
  baixa: "baixa",
};

function Item({
  rotulo,
  children,
  alerta,
  confianca,
}: {
  rotulo: string;
  children: ReactNode;
  alerta?: { nivel: "erro" | "alerta"; mensagem: string }[];
  confianca?: string;
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-sm text-texto-suave">{rotulo}</dt>
      <dd className="font-medium">
        {children}
        {confianca && ROTULO_CONFIANCA[confianca] && (
          <span className="mt-1 flex items-start gap-1 text-sm font-normal text-alerta">
            <Sparkles aria-hidden className="mt-0.5 size-4 shrink-0" />
            <span>Lido pela IA com confiança {ROTULO_CONFIANCA[confianca]}: compare com o documento.</span>
          </span>
        )}
        {alerta?.map((a) => (
          <span key={a.mensagem} className={cn("mt-1 flex items-start gap-1 text-sm font-normal", a.nivel === "erro" ? "text-perigo" : "text-alerta")}>
            {a.nivel === "erro" ? <XCircle aria-hidden className="mt-0.5 size-4 shrink-0" /> : <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0" />}
            <span>
              <span className="sr-only">{a.nivel === "erro" ? "Erro: " : "Atenção: "}</span>
              {a.mensagem}
            </span>
          </span>
        ))}
      </dd>
    </div>
  );
}

function Secao({ id, titulo, children, acoes }: { id: string; titulo: string; children: ReactNode; acoes?: ReactNode }) {
  return (
    <section aria-labelledby={id} className="@container rounded-xl border border-borda bg-superficie p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2 id={id} className="text-lg font-semibold tracking-tight">
          {titulo}
        </h2>
        {acoes}
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

const quant = (d: { toString(): string }) => Number(d.toString()).toLocaleString("pt-BR", { maximumFractionDigits: 4 });
const unit = (d: { toString(): string }) => `R$ ${Number(d.toString()).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 4 })}`;

export default async function PaginaNota({ params, searchParams }: PageProps<"/painel/contratos/[id]/fiscalizacao/[fid]/notas/[nid]">) {
  const { id, fid, nid } = await params;
  const sp = await searchParams;
  const acesso = await exigirFiscalizacao(id, "ver");
  const n = await db.notaFiscal.findFirst({
    where: { id: nid, fiscalizacaoId: fid, fiscalizacao: { contratoId: id } },
    include: {
      itens: {
        orderBy: { ordem: "asc" },
        include: {
          contratoItem: { select: { numero: true, descricao: true } },
        },
      },
      retencoes: true,
      glosas: {
        orderBy: { createdAt: "asc" },
        include: { item: { select: { ordem: true, descricao: true } } },
      },
      fiscalizacao: {
        include: {
          contrato: {
            select: {
              numero: true,
              valorGlobal: true,
              prazoPagamentoDias: true,
              fornecedor: { select: { razaoSocial: true } },
            },
          },
        },
      },
    },
  });
  if (!n) notFound();
  const f = n.fiscalizacao;
  const c = f.contrato;
  const [divergencias, cfg] = await Promise.all([divergenciasDaNota(n.id), configuracao()]);
  const doCampo = (...campos: string[]) => divergencias.filter((d) => campos.includes(d.campo));
  const erros = divergencias.filter((d) => d.nivel === "erro");
  const t = totaisDaNota(n);
  const valorContratacao = c.valorGlobal ? centavosDeTexto(Number(c.valorGlobal.toString()).toFixed(2)) : null;
  const prazos = prazosPagamento({
    recebimento: n.dataRecebimento,
    liquidacao: n.dataAteste,
    valorContratacaoCentavos: valorContratacao ?? Number.MAX_SAFE_INTEGER,
    limitePequenosCredoresCentavos: cfg.limitePequenosCredores,
    prazoTermoReferenciaDias: c.prazoPagamentoDias,
  });
  const editavel = acesso.editar && f.status === "RASCUNHO";
  const base = `/painel/contratos/${id}/fiscalizacao/${fid}`;
  const conf = n.origem === "IA" ? ((n.dadosOrigem as { confianca?: Record<string, string> } | null)?.confianca ?? {}) : {};
  const anexo = n.arquivoId
    ? await db.anexo.findUnique({
        where: { id: n.arquivoId },
        select: { id: true, mime: true, nomeOriginal: true },
      })
    : null;
  const itensGlosa = n.itens.map((i) => ({
    id: i.id,
    rotulo: `Item ${i.ordem}: ${i.descricao}`,
  }));

  return (
    <>
      <p className="mb-2 text-sm">
        <Link href={`/painel/contratos/${id}`}>Contrato {c.numero}</Link> / <Link href={base}>{mesPorExtenso(f.competencia)}</Link>
      </p>
      <TituloPagina
        titulo={`Nota nº ${n.numero}${n.serie ? `, série ${n.serie}` : ""}`}
        descricao={`${ROTULO_INSTRUMENTO[n.tipoInstrumento]} · ${ROTULO_ORIGEM[n.origem]} · ${ROTULO_STATUS_NOTA[n.status]}`}
        acoes={
          editavel && (
            <BotaoLink href={`${base}/notas/${n.id}/editar`} variante="secundario">
              <Pencil aria-hidden className="size-4" /> Corrigir dados
            </BotaoLink>
          )
        }
      />
      {sp.salvo && (
        <Aviso tipo="sucesso" className="mb-6">
          Nota salva. Confira os pontos abaixo e confirme a conferência.
        </Aviso>
      )}
      {n.origem !== "MANUAL" && n.status === "RASCUNHO" && (
        <Aviso tipo="info" className="mb-6">
          Os dados foram lidos do arquivo. Compare com o documento antes de confirmar: quem confere e responde pela nota é o fiscal.
        </Aviso>
      )}

      <div className={anexo ? "grid items-start gap-6 xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]" : undefined}>
        {anexo && <VisualizadorArquivo anexoId={anexo.id} mime={anexo.mime} nome={anexo.nomeOriginal} />}
        <div className="flex flex-col gap-6">
          <Secao id="dados" titulo="Dados da nota">
            <dl className="grid gap-x-8 gap-y-5 @md:grid-cols-2 @3xl:grid-cols-3">
              <Item rotulo="Emitente" alerta={doCampo("cnpjEmitente")} confianca={conf.cnpjEmitente}>
                <span className="whitespace-nowrap tabular-nums">{formatarCnpj(n.cnpjEmitente)}</span>
                {c.fornecedor && <span className="block text-sm font-normal text-texto-suave">Contratada: {c.fornecedor.razaoSocial}</span>}
              </Item>
              <Item rotulo="Tomador" alerta={doCampo("cnpjTomador")} confianca={conf.cnpjTomador}>
                <span className="whitespace-nowrap tabular-nums">{n.cnpjTomador ? formatarCnpj(n.cnpjTomador) : "–"}</span>
              </Item>
              <Item rotulo="Número" alerta={doCampo("numero")} confianca={conf.numero}>
                {n.numero}
                {n.serie && `, série ${n.serie}`}
              </Item>
              {n.chave && (
                <Item rotulo="Chave de acesso" alerta={doCampo("chave")}>
                  <span className="break-all tabular-nums">{n.chave}</span>
                </Item>
              )}
              {!n.chave && doCampo("chave").length > 0 && (
                <Item rotulo="Chave de acesso" alerta={doCampo("chave")}>
                  –
                </Item>
              )}
              <Item rotulo="Emissão" confianca={conf.dataEmissao}>
                {formatarDia(n.dataEmissao)}
              </Item>
              <Item rotulo="Mês de referência" alerta={doCampo("competencia")} confianca={conf.competencia}>
                {n.competencia ? mesCurto(n.competencia) : "–"}
              </Item>
            </dl>
          </Secao>

          <Secao id="itens" titulo="Itens">
            {doCampo("itens", "valorBruto").map((a) => (
              <Aviso key={a.mensagem} tipo={a.nivel === "erro" ? "erro" : "alerta"} className="mb-4">
                {a.mensagem}
              </Aviso>
            ))}
            {(conf.itens === "baixa" || conf.itens === "media" || conf.valorBruto === "baixa" || conf.valorBruto === "media") && (
              <Aviso tipo="alerta" className="mb-4">
                A IA leu os valores com confiança {ROTULO_CONFIANCA[conf.valorBruto ?? ""] ?? ROTULO_CONFIANCA[conf.itens ?? ""]}. Compare itens e valor com o
                documento.
              </Aviso>
            )}
            {n.itens.length === 0 ? (
              <p className="text-texto-suave">A nota não tem itens.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <caption className="sr-only">Itens da nota</caption>
                  <thead className="text-left text-texto-suave">
                    <tr>
                      <th scope="col" className="py-2 pr-3 font-medium">
                        Descrição
                      </th>
                      <th scope="col" className="py-2 pr-3 font-medium">
                        Item do contrato
                      </th>
                      <th scope="col" className="py-2 pr-3 text-right font-medium">
                        Quantidade
                      </th>
                      <th scope="col" className="py-2 pr-3 text-right font-medium">
                        Unitário
                      </th>
                      <th scope="col" className="py-2 text-right font-medium">
                        Total
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-borda">
                    {n.itens.map((i) => (
                      <tr key={i.id}>
                        <td className="py-2 pr-3">{i.descricao}</td>
                        <td className="py-2 pr-3">{i.contratoItem ? `Item ${i.contratoItem.numero}` : <span className="text-alerta">Não associado</span>}</td>
                        <td className="py-2 pr-3 text-right tabular-nums">
                          {quant(i.quantidade)} {i.unidade}
                        </td>
                        <td className="py-2 pr-3 text-right whitespace-nowrap tabular-nums">{unit(i.valorUnitario)}</td>
                        <td className="py-2 text-right whitespace-nowrap tabular-nums">{formatarReais(i.valorTotal)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Secao>

          <Secao id="glosas" titulo="Glosas">
            {n.glosas.length === 0 ? (
              <p className="text-texto-suave">Nenhuma glosa nesta nota.</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {n.glosas.map((g) => (
                  <li key={g.id} className="rounded-lg border border-borda p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-medium tabular-nums">
                          {formatarReais(g.valor)}
                          <span className="font-normal text-texto-suave">
                            {" "}
                            ·{" "}
                            {g.modo === "PERCENTUAL" && g.percentual
                              ? `${Number(g.percentual.toString()).toLocaleString("pt-BR")}% sobre `
                              : "valor fixo sobre "}
                            {g.item ? `o item ${g.item.ordem}` : "a nota inteira"}
                          </span>
                        </p>
                        <p className="mt-1 text-sm">{g.motivo}</p>
                        {g.fundamento && <p className="text-sm text-texto-suave">Fundamento: {g.fundamento}</p>}
                      </div>
                      {editavel && (
                        <form action={removerGlosaAcao}>
                          <input type="hidden" name="id" value={g.id} />
                          <input type="hidden" name="notaId" value={n.id} />
                          <button type="submit" className="min-h-11 rounded-md px-2 text-sm text-perigo hover:bg-perigo-sutil">
                            Remover
                            <span className="sr-only"> a glosa de {formatarReais(g.valor)}</span>
                          </button>
                        </form>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {editavel && (
              <details className="group mt-5 rounded-lg border border-borda">
                <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-4 font-medium text-primaria">
                  <Scissors aria-hidden className="size-4" />
                  Registrar glosa
                  <ChevronDown aria-hidden className="ml-auto size-4 transition-transform group-open:rotate-180 motion-reduce:transition-none" />
                </summary>
                <div className="border-t border-borda p-4">
                  <FormularioGlosa notaId={n.id} itens={itensGlosa} />
                </div>
              </details>
            )}
          </Secao>

          <Secao id="calculo" titulo="Memória de cálculo">
            <dl className="max-w-md text-sm">
              {[
                ["Valor faturado", formatarReais(t.bruto)],
                ["+ Juros", formatarReais(t.juros)],
                ["+ Multa", formatarReais(t.multa)],
                ["− Glosas", formatarReais(t.glosa)],
              ].map(([r, v]) => (
                <div key={r} className="flex justify-between gap-4 py-1">
                  <dt>{r}</dt>
                  <dd className="tabular-nums">{v}</dd>
                </div>
              ))}
              <div className="mt-1 flex justify-between gap-4 border-t border-borda-controle pt-2 text-base font-semibold">
                <dt>Valor líquido</dt>
                <dd className="tabular-nums">{formatarReais(t.liquido)}</dd>
              </div>
            </dl>
            {n.retencoes.length > 0 && (
              <>
                <h3 className="mt-6 mb-2 text-sm font-medium text-texto-suave">Retenções destacadas na nota (feitas pelo setor financeiro)</h3>
                <ul className="max-w-md text-sm">
                  {n.retencoes.map((r) => (
                    <li key={r.id} className="flex justify-between gap-4 py-1">
                      <span>{ROTULO_RETENCAO[r.tipo]}</span>
                      <span className="tabular-nums">{formatarReais(r.valor)}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <p className="mt-4 text-sm text-texto-suave">Valores calculados pelo sistema, em centavos, com arredondamento meio para cima.</p>
          </Secao>

          <Secao id="prazos" titulo="Prazos de pagamento">
            <dl className="grid gap-x-8 gap-y-5 @xl:grid-cols-3">
              <Item rotulo="Recebida em">{n.dataRecebimento ? formatarDia(n.dataRecebimento) : "–"}</Item>
              <Item rotulo={`Liquidar até (${prazos.dias} dias úteis)`}>
                {prazos.limiteLiquidacao ? formatarDia(prazos.limiteLiquidacao) : "Informe a data de recebimento"}
              </Item>
              <Item rotulo={`Pagar até (${prazos.dias} dias úteis)`}>
                {prazos.limitePagamento ? formatarDia(prazos.limitePagamento) : "–"}
                {!n.dataAteste && prazos.limitePagamento && (
                  <span className="block text-sm font-normal text-texto-suave">Contado do último dia para liquidar.</span>
                )}
              </Item>
            </dl>
            <p className="mt-4 text-sm text-texto-suave">
              IN SEGES/ME nº 77/2022, art. 7º.{" "}
              {prazos.dias === 5 ? "Prazos reduzidos à metade: o valor do contrato não passa" : "Prazo cheio: o valor do contrato passa"} do limite de{" "}
              {formatarReais(cfg.limitePequenosCredores)} (art. 75, II, da Lei 14.133). Dias úteis sem os feriados nacionais.
              {valorContratacao === null && " O contrato não tem valor global cadastrado; o prazo cheio foi usado."}
            </p>
            {prazos.divergente && prazos.limiteTermoReferencia && (
              <Aviso tipo="alerta" className="mt-4">
                O Termo de Referência prevê {c.prazoPagamentoDias} dias, o que dá {formatarDia(prazos.limiteTermoReferencia)}. Confira qual prazo vale para este
                contrato.
              </Aviso>
            )}
          </Secao>

          {acesso.editar && (
            <Secao id="conferencia" titulo="Conferência">
              {n.status === "CONFIRMADA" ? (
                <p>
                  Nota conferida
                  {n.confirmadaEm &&
                    ` em ${new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" }).format(n.confirmadaEm)}`}
                  .
                </p>
              ) : f.status !== "RASCUNHO" ? (
                <p className="text-texto-suave">A fiscalização já avançou. Volte para “Rascunho” para conferir esta nota.</p>
              ) : (
                <div className="flex flex-col gap-4">
                  {erros.length > 0 ? (
                    <Aviso tipo="erro">
                      Corrija {erros.length === 1 ? "o ponto marcado em vermelho" : `os ${erros.length} pontos marcados em vermelho`} antes de confirmar.
                    </Aviso>
                  ) : (
                    <p>Confira os dados com o documento. Ao confirmar, a nota entra na Lista de Verificação e nos Termos de Recebimento.</p>
                  )}
                  <div className="flex flex-wrap items-start gap-3">
                    <BotaoConfirmarNota notaId={n.id} bloqueado={erros.length > 0} />
                  </div>
                </div>
              )}
              {n.status === "CONFIRMADA" && (
                <p className="mt-6 border-t border-borda pt-4">
                  <Link href={`${base}/notas/${n.id}/contratosgov`} className="font-medium">
                    Guia para lançar no Contratos.gov.br
                  </Link>
                  <span className="block text-sm text-texto-suave">Aba por aba, com cada valor pronto para copiar.</span>
                </p>
              )}
              {(f.status === "DEFINITIVO_ASSINADO" || f.status === "LANCADO_CONTRATOSGOV" || n.lancadaContratosGov) && (
                <div className="mt-6 border-t border-borda pt-4">
                  <h3 className="mb-2 font-medium">Lançamento no Contratos.gov.br</h3>
                  {n.lancadaContratosGov && <p className="mb-3 text-sm">Lançada em {formatarDia(n.lancadaContratosGov)}.</p>}
                  <FormularioLancamento notaId={n.id} hoje={paraInput(n.lancadaContratosGov ?? hoje())} />
                </div>
              )}
              {editavel && n.status === "RASCUNHO" && (
                <form action={excluirNotaAcao} className="mt-6 border-t border-borda pt-4">
                  <input type="hidden" name="notaId" value={n.id} />
                  <button type="submit" className="min-h-11 rounded-md px-2 text-sm font-medium text-perigo hover:bg-perigo-sutil">
                    Excluir esta nota
                  </button>
                </form>
              )}
            </Secao>
          )}
        </div>
      </div>
    </>
  );
}
