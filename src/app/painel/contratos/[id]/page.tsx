import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarPlus, ChevronDown, ClipboardCheck, ListPlus, Pencil, Receipt, UserPlus, UserRound } from "lucide-react";
import type { ReactNode } from "react";
import { db } from "@/core/db";
import { exigirPermissao } from "@/core/auth/sessao";
import { formatarCnpj } from "@/core/cnpj";
import { BotaoLink } from "@/ui/components/botao";
import { TituloPagina } from "@/ui/components/titulo";
import { Aviso } from "@/ui/components/aviso";
import { cn } from "@/core/util";
import { P } from "@/modules/contratos/permissoes";
import {
  ORDEM_FUNCAO,
  ROTULO_FUNCAO_PLURAL,
  ROTULO_MARCO,
  ROTULO_SITUACAO,
  ROTULO_SITUACAO_MARCO,
  ROTULO_TIPO,
} from "@/modules/contratos/rotulos";
import { formatarDia, formatarMoeda, hoje } from "@/modules/contratos/datas";
import { usaRepactuacao } from "@/modules/contratos/regras";
import { SeloPrazo, VERBO_VIGENCIA } from "@/modules/contratos/ui/prazo";
import { dispensarAcao } from "../acoes";
import { FormularioAndamento, FormularioDesignar, FormularioNovoMarco } from "./formularios";
import { FormularioEmpenho, FormularioItemContrato, FormularioNovaFiscalizacao } from "./fiscalizacao/formularios";
import { desativarAcao } from "../acoes-fiscalizacao";
import { acessoContrato } from "@/modules/contratos/fiscalizacao/acesso";
import { ROTULO_STATUS_FISC, ROTULO_TIPO_LISTA, mesPorExtenso } from "@/modules/contratos/fiscalizacao/rotulos";
import { formatarReais, totaisDaNota } from "@/modules/contratos/fiscalizacao/calculos";

export async function generateMetadata({ params }: PageProps<"/painel/contratos/[id]">) {
  const { id } = await params;
  const c = await db.contrato.findUnique({ where: { id }, select: { numero: true } });
  return { title: c ? `Contrato ${c.numero}` : "Contrato" };
}

function Item({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-sm text-texto-suave">{rotulo}</dt>
      <dd className="font-medium">{children}</dd>
    </div>
  );
}

function Secao({ id, titulo, descricao, children }: { id: string; titulo: string; descricao?: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="rounded-xl border border-borda bg-superficie p-5 sm:p-6">
      <h2 id={id} className="text-lg font-semibold tracking-tight">
        {titulo}
      </h2>
      {descricao && <p className="mt-1 text-sm text-texto-suave">{descricao}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Expansivel({ rotulo, icone, children }: { rotulo: string; icone: ReactNode; children: ReactNode }) {
  return (
    <details className="group mt-5 rounded-lg border border-borda">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-4 font-medium text-primaria">
        {icone}
        {rotulo}
        <ChevronDown aria-hidden className="ml-auto size-4 transition-transform group-open:rotate-180 motion-reduce:transition-none" />
      </summary>
      <div className="border-t border-borda p-4">{children}</div>
    </details>
  );
}

export default async function Contrato({ params, searchParams }: PageProps<"/painel/contratos/[id]">) {
  const u = await exigirPermissao(P.ver);
  const { id } = await params;
  const sp = await searchParams;
  const c = await db.contrato.findUnique({
    where: { id },
    include: {
      fornecedor: true,
      responsaveis: {
        where: { ativo: true },
        orderBy: [{ substituto: "asc" }, { createdAt: "asc" }],
        include: { servidor: { select: { nome: true, cargo: true, siape: true, setor: { select: { sigla: true } } } } },
      },
      marcos: { orderBy: { dataPrevista: "asc" } },
      itens: { where: { ativo: true }, orderBy: { numero: "asc" } },
      empenhos: { where: { ativo: true }, orderBy: { numero: "asc" } },
    },
  });
  if (!c) notFound();
  const acesso = await acessoContrato(c.id, u);
  const fiscalizacoes = acesso.ver
    ? await db.fiscalizacao.findMany({
        where: { contratoId: c.id },
        orderBy: { competencia: "desc" },
        include: { notas: { select: { valorBruto: true, juros: true, multa: true, glosas: { select: { valor: true } } } } },
      })
    : [];
  const h = hoje();
  const mesAnterior = new Date(Date.UTC(h.getUTCFullYear(), h.getUTCMonth() - 1, 1)).toISOString().slice(0, 7);
  const pode = u.pode(P.gerenciar);
  const abertos = c.marcos.filter((m) => m.situacao === "PREVISTO" || m.situacao === "EM_ANDAMENTO");
  const fechados = c.marcos.filter((m) => !abertos.includes(m)).reverse();
  const servidores = pode
    ? (
        await db.servidor.findMany({
          where: { ativo: true },
          orderBy: { nome: "asc" },
          select: { id: true, nome: true, cargo: true, setor: { select: { sigla: true } } },
        })
      ).map((s) => ({ id: s.id, nome: s.nome, detalhe: [s.cargo, s.setor?.sigla].filter(Boolean).join(", ") }))
    : [];
  const revisao = usaRepactuacao(c.tipo) ? "Repactuação" : "Reajuste";

  return (
    <>
      <p className="mb-2 text-sm">
        <Link href="/painel/contratos">Contratos</Link>
      </p>
      <TituloPagina
        titulo={`Contrato ${c.numero}`}
        descricao={c.objeto}
        acoes={
          pode && (
            <BotaoLink href={`/painel/contratos/${c.id}/editar`} variante="secundario">
              <Pencil aria-hidden className="size-4" /> Editar dados
            </BotaoLink>
          )
        }
      />
      {sp.salvo && (
        <Aviso tipo="sucesso" className="mb-6">
          Contrato salvo.
        </Aviso>
      )}

      <div className="flex flex-col gap-6">
        <Secao id="dados" titulo="Dados do contrato">
          <dl className="grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
            <Item rotulo="Situação">{ROTULO_SITUACAO[c.situacao]}</Item>
            <Item rotulo="Tipo">{ROTULO_TIPO[c.tipo]}</Item>
            <Item rotulo="Empresa contratada">
              {c.fornecedor ? (
                <>
                  {c.fornecedor.nomeFantasia ?? c.fornecedor.razaoSocial}
                  <span className="block text-sm font-normal text-texto-suave tabular-nums">CNPJ {formatarCnpj(c.fornecedor.cnpj)}</span>
                </>
              ) : (
                "–"
              )}
            </Item>
            <Item rotulo="Vigência">
              <span className="tabular-nums">{formatarDia(c.vigenciaInicio)}</span> a{" "}
              {c.situacao === "VIGENTE" ? <SeloPrazo data={c.vigenciaFim} verbo={VERBO_VIGENCIA} className="inline-flex" /> : formatarDia(c.vigenciaFim)}
            </Item>
            <Item rotulo="Prorrogação">
              {c.prorrogavel ? (c.vigenciaMaxima ? `Possível até ${formatarDia(c.vigenciaMaxima)}` : "Possível") : "Não prevista"}
            </Item>
            <Item rotulo="Processo SEI">{c.processo ?? "–"}</Item>
            <Item rotulo="Valor mensal">
              <span className="tabular-nums">{formatarMoeda(c.valorMensal)}</span>
            </Item>
            <Item rotulo="Valor global">
              <span className="tabular-nums">{formatarMoeda(c.valorGlobal)}</span>
            </Item>
            <Item rotulo={`${revisao}: data-base`}>
              {c.dataBase ? formatarDia(c.dataBase) : "–"}
              {!usaRepactuacao(c.tipo) && c.indiceReajuste && <span className="block text-sm font-normal text-texto-suave">Índice: {c.indiceReajuste}</span>}
            </Item>
            {c.assinadoEm && <Item rotulo="Assinado em">{formatarDia(c.assinadoEm)}</Item>}
            <Item rotulo="Prazo de pagamento no Termo de Referência">{c.prazoPagamentoDias ? `${c.prazoPagamentoDias} dias` : "–"}</Item>
            <Item rotulo="Lista de verificação (Contratos.gov.br)">{c.tipoLista ? ROTULO_TIPO_LISTA[c.tipoLista] : "–"}</Item>
          </dl>
          {c.observacoes && <p className="mt-5 border-t border-borda pt-4 text-sm whitespace-pre-line">{c.observacoes}</p>}
        </Secao>

        <Secao id="equipe" titulo="Gestão e fiscalização" descricao="Servidores designados por portaria. Quem tem conta no sistema recebe os avisos de prazo.">
          {c.responsaveis.length === 0 ? (
            <p className="text-texto-suave">Nenhum gestor ou fiscal designado ainda.</p>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2">
              {ORDEM_FUNCAO.map((f) => {
                const lista = c.responsaveis.filter((r) => r.funcao === f);
                if (!lista.length) return null;
                return (
                  <div key={f}>
                    <h3 className="mb-2 text-sm font-medium text-texto-suave">{ROTULO_FUNCAO_PLURAL[f]}</h3>
                    <ul className="flex flex-col gap-2">
                      {lista.map((r) => (
                        <li key={r.id} className="flex items-start gap-3 rounded-lg bg-bg-sutil p-3">
                          <UserRound aria-hidden className="mt-0.5 size-5 shrink-0 text-texto-suave" />
                          <div className="min-w-0 flex-1">
                            <p className="font-medium">
                              {r.servidor.nome}
                              {r.substituto && <span className="ml-2 text-sm font-normal text-texto-suave">(substituto)</span>}
                            </p>
                            <p className="text-sm text-texto-suave">
                              {[r.servidor.cargo, r.servidor.setor?.sigla, r.portaria, r.desde && `desde ${formatarDia(r.desde)}`].filter(Boolean).join(" · ")}
                            </p>
                          </div>
                          {pode && (
                            <form action={dispensarAcao}>
                              <input type="hidden" name="id" value={r.id} />
                              <button type="submit" className="min-h-11 rounded-md px-2 text-sm text-perigo hover:bg-perigo-sutil">
                                Dispensar<span className="sr-only"> {r.servidor.nome}</span>
                              </button>
                            </form>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          )}
          {pode && (
            <Expansivel rotulo="Designar gestor ou fiscal" icone={<UserPlus aria-hidden className="size-4" />}>
              <FormularioDesignar contratoId={c.id} servidores={servidores} />
            </Expansivel>
          )}
        </Secao>

        {acesso.ver && (
          <Secao id="fiscalizacao" titulo="Fiscalização mensal" descricao="Notas, glosas e recebimentos de cada mês de referência.">
            {fiscalizacoes.length === 0 ? (
              <p className="text-texto-suave">Nenhum mês aberto ainda.</p>
            ) : (
              <ul className="divide-y divide-borda">
                {fiscalizacoes.map((f) => {
                  const liquido = f.notas.reduce((s, n) => s + totaisDaNota(n).liquido, 0);
                  return (
                    <li key={f.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                      <div>
                        <Link href={`/painel/contratos/${c.id}/fiscalizacao/${f.id}`} className="font-medium">
                          {mesPorExtenso(f.competencia)}
                        </Link>
                        <p className="text-sm text-texto-suave">
                          {ROTULO_STATUS_FISC[f.status]} · {f.notas.length} {f.notas.length === 1 ? "nota" : "notas"}
                        </p>
                      </div>
                      <span className="tabular-nums text-sm">{f.notas.length ? `${formatarReais(liquido)} líquido` : ""}</span>
                    </li>
                  );
                })}
              </ul>
            )}
            {acesso.editar && c.situacao === "VIGENTE" && (
              <Expansivel rotulo="Abrir fiscalização de um mês" icone={<ClipboardCheck aria-hidden className="size-4" />}>
                <FormularioNovaFiscalizacao contratoId={c.id} sugestao={mesAnterior} />
              </Expansivel>
            )}
          </Secao>
        )}

        <Secao id="itens" titulo="Itens e empenhos" descricao="Itens da planilha do contrato e notas de empenho que pagam as notas fiscais.">
          <h3 className="mb-2 text-sm font-medium text-texto-suave">Itens</h3>
          {c.itens.length === 0 ? (
            <p className="text-texto-suave">Nenhum item cadastrado.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <caption className="sr-only">Itens do contrato</caption>
                <thead className="text-left text-texto-suave">
                  <tr>
                    <th scope="col" className="py-2 pr-3 font-medium">Item</th>
                    <th scope="col" className="py-2 pr-3 font-medium">Descrição</th>
                    <th scope="col" className="py-2 pr-3 text-right font-medium">Quantidade</th>
                    <th scope="col" className="py-2 pr-3 text-right font-medium">Valor unitário</th>
                    {pode && <th scope="col" className="py-2 font-medium"><span className="sr-only">Ações</span></th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-borda">
                  {c.itens.map((i) => (
                    <tr key={i.id}>
                      <td className="py-2 pr-3 tabular-nums">{i.numero}</td>
                      <td className="py-2 pr-3">{i.descricao}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">
                        {Number(i.quantidade.toString()).toLocaleString("pt-BR")} {i.unidade}
                      </td>
                      <td className="py-2 pr-3 text-right tabular-nums">{formatarMoeda(i.valorUnitario)}</td>
                      {pode && (
                        <td className="py-1 text-right">
                          <form action={desativarAcao}>
                            <input type="hidden" name="tipo" value="item" />
                            <input type="hidden" name="id" value={i.id} />
                            <button type="submit" className="min-h-11 rounded-md px-2 text-perigo hover:bg-perigo-sutil">
                              Remover<span className="sr-only"> item {i.numero}</span>
                            </button>
                          </form>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {pode && (
            <Expansivel rotulo="Incluir item" icone={<ListPlus aria-hidden className="size-4" />}>
              <FormularioItemContrato contratoId={c.id} proximo={(c.itens.at(-1)?.numero ?? 0) + 1} />
            </Expansivel>
          )}

          <h3 className="mt-8 mb-2 text-sm font-medium text-texto-suave">Empenhos</h3>
          {c.empenhos.length === 0 ? (
            <p className="text-texto-suave">Nenhum empenho cadastrado.</p>
          ) : (
            <ul className="divide-y divide-borda text-sm">
              {c.empenhos.map((e) => (
                <li key={e.id} className="flex flex-wrap items-center justify-between gap-3 py-2">
                  <span>
                    <span className="font-medium tabular-nums">{e.numero}</span>
                    {e.subelemento && <span className="text-texto-suave"> · subelemento {e.subelemento}</span>}
                  </span>
                  <span className="flex items-center gap-3 tabular-nums">
                    {formatarMoeda(e.valor)}
                    {e.saldo && <span className="text-texto-suave">saldo {formatarMoeda(e.saldo)}</span>}
                    {pode && (
                      <form action={desativarAcao}>
                        <input type="hidden" name="tipo" value="empenho" />
                        <input type="hidden" name="id" value={e.id} />
                        <button type="submit" className="min-h-11 rounded-md px-2 text-perigo hover:bg-perigo-sutil">
                          Remover<span className="sr-only"> empenho {e.numero}</span>
                        </button>
                      </form>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {pode && (
            <Expansivel rotulo="Incluir empenho" icone={<Receipt aria-hidden className="size-4" />}>
              <FormularioEmpenho contratoId={c.id} />
            </Expansivel>
          )}
        </Secao>

        <Secao id="prazos" titulo="Prazos" descricao="Prorrogações, repactuações, reajustes, aditivos e apostilamentos. A equipe recebe aviso 120, 90, 60, 30, 15 e 7 dias antes.">
          {abertos.length === 0 ? (
            <p className="text-texto-suave">Nenhum prazo em aberto.</p>
          ) : (
            <ol className="flex flex-col gap-3">
              {abertos.map((m) => (
                <li key={m.id} className="rounded-lg border border-borda p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-medium">{m.titulo ?? ROTULO_MARCO[m.tipo]}</p>
                      <p className="text-sm text-texto-suave">
                        {m.titulo && !m.titulo.startsWith(ROTULO_MARCO[m.tipo]) && <>{ROTULO_MARCO[m.tipo]} · </>}
                        {ROTULO_SITUACAO_MARCO[m.situacao]}
                        {m.documento && <> · {m.documento}</>}
                      </p>
                      {m.observacoes && <p className="mt-1 text-sm">{m.observacoes}</p>}
                    </div>
                    <SeloPrazo data={m.dataPrevista} className="text-sm" />
                  </div>
                  {pode && (
                    <details className="group">
                      <summary className="mt-2 inline-flex min-h-11 cursor-pointer list-none items-center gap-1 text-sm font-medium text-primaria">
                        Registrar andamento<span className="sr-only"> de {m.titulo ?? ROTULO_MARCO[m.tipo]}</span>
                        <ChevronDown aria-hidden className="size-4 transition-transform group-open:rotate-180 motion-reduce:transition-none" />
                      </summary>
                      <FormularioAndamento id={m.id} tipo={m.tipo} situacao={m.situacao} />
                    </details>
                  )}
                </li>
              ))}
            </ol>
          )}
          {pode && (
            <Expansivel rotulo="Registrar outro prazo" icone={<CalendarPlus aria-hidden className="size-4" />}>
              <FormularioNovoMarco contratoId={c.id} />
            </Expansivel>
          )}
          {fechados.length > 0 && (
            <div className="mt-6">
              <h3 className="mb-2 text-sm font-medium text-texto-suave">Histórico</h3>
              <ul className="divide-y divide-borda text-sm">
                {fechados.map((m) => (
                  <li key={m.id} className={cn("flex flex-wrap justify-between gap-2 py-2", m.situacao === "CANCELADO" && "text-texto-suave")}>
                    <span>
                      <span className="font-medium">{m.titulo ?? ROTULO_MARCO[m.tipo]}</span> – {ROTULO_SITUACAO_MARCO[m.situacao].toLowerCase()}
                      {m.novaVigenciaFim && <>, vigência até {formatarDia(m.novaVigenciaFim)}</>}
                      {m.percentual && <>, {Number(m.percentual.toString()).toLocaleString("pt-BR")}%</>}
                      {m.novoValorMensal && <>, novo valor mensal {formatarMoeda(m.novoValorMensal)}</>}
                      {m.documento && <> ({m.documento})</>}
                    </span>
                    <span className="tabular-nums text-texto-suave">{formatarDia(m.dataPrevista)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Secao>
      </div>
    </>
  );
}
