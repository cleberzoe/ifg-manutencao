import Link from "next/link";
import { notFound } from "next/navigation";
import { Check, ChevronDown, FileUp, ListChecks, PenLine } from "lucide-react";
import { db } from "@/core/db";
import { BotaoLink } from "@/ui/components/botao";
import { TituloPagina } from "@/ui/components/titulo";
import { Aviso } from "@/ui/components/aviso";
import { cn } from "@/core/util";
import { exigirFiscalizacao } from "@/modules/contratos/fiscalizacao/acesso";
import { formatarReais, totaisDaNota } from "@/modules/contratos/fiscalizacao/calculos";
import {
  ORDEM_STATUS,
  PROXIMO_PASSO,
  ROTULO_INSTRUMENTO,
  ROTULO_STATUS_FISC,
  ROTULO_STATUS_NOTA,
  mesPorExtenso,
} from "@/modules/contratos/fiscalizacao/rotulos";
import { formatarDia } from "@/modules/contratos/datas";
import { BotaoStatus } from "../formularios";
import { EnvioNotas } from "../envio-notas";
import { iaDisponivel } from "@/modules/contratos/fiscalizacao/ia/cliente";
import { LIMITE_ARQUIVO_SERVIDOR, envioDiretoDisponivel } from "@/modules/contratos/fiscalizacao/servico";
import { ROTULO_FUNCAO } from "@/modules/contratos/rotulos";
import { BotaoGerar, GerarDocumentosDoMes } from "../documentos";

/** Leitura com IA: até ~3 min por arquivo (o plano Hobby da Vercel permite 300 s). */
export const maxDuration = 300;

const fmtHora = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "America/Sao_Paulo",
});

async function carregar(id: string, fid: string) {
  const f = await db.fiscalizacao.findFirst({
    where: { id: fid, contratoId: id },
    include: {
      contrato: { select: { id: true, numero: true, objeto: true } },
      notas: {
        orderBy: { dataEmissao: "asc" },
        include: {
          glosas: { select: { valor: true } },
          retencoes: { select: { valor: true } },
        },
      },
      eventos: { orderBy: { createdAt: "desc" }, take: 30 },
      documentos: { orderBy: { createdAt: "asc" }, include: { tipoDocumento: true, responsavel: { select: { nome: true } } } },
    },
  });
  if (!f) notFound();
  return f;
}

export async function generateMetadata({ params }: PageProps<"/painel/contratos/[id]/fiscalizacao/[fid]">) {
  const { id, fid } = await params;
  const f = await db.fiscalizacao.findFirst({
    where: { id: fid, contratoId: id },
    select: { competencia: true, contrato: { select: { numero: true } } },
  });
  return {
    title: f ? `Fiscalização de ${mesPorExtenso(f.competencia)}, contrato ${f.contrato.numero}` : "Fiscalização",
  };
}

export default async function PaginaFiscalizacao({ params }: PageProps<"/painel/contratos/[id]/fiscalizacao/[fid]">) {
  const { id, fid } = await params;
  const acesso = await exigirFiscalizacao(id, "ver");
  const f = await carregar(id, fid);
  const etapa = ORDEM_STATUS.indexOf(f.status);
  const anterior = ORDEM_STATUS[etapa - 1];
  const proximo = ORDEM_STATUS[etapa + 1];
  const emRascunho = f.status === "RASCUNHO";
  const podeAvancar = acesso.editar && proximo && (proximo !== "DEFINITIVO_ASSINADO" || acesso.definitivo);
  const podeVoltar = acesso.editar && anterior && (f.status !== "DEFINITIVO_ASSINADO" || acesso.definitivo || acesso.geral);
  const totais = f.notas.map((n) => ({ n, t: totaisDaNota(n) }));
  const soma = totais.reduce(
    (s, { t }) => ({
      bruto: s.bruto + t.bruto + t.juros + t.multa,
      glosa: s.glosa + t.glosa,
      liquido: s.liquido + t.liquido,
    }),
    { bruto: 0, glosa: 0, liquido: 0 },
  );
  const base = `/painel/contratos/${id}/fiscalizacao/${fid}`;
  const docsLiberados = etapa >= ORDEM_STATUS.indexOf("NOTAS_CONFERIDAS");
  const [tipos, fiscais] = await Promise.all([
    db.tipoDocumento.findMany({ where: { ativo: true, modelos: { some: { ativo: true } } }, orderBy: { createdAt: "asc" } }),
    db.contratoResponsavel.findMany({
      where: { contratoId: id, ativo: true, funcao: { in: ["FISCAL_TECNICO", "FISCAL_ADMINISTRATIVO", "FISCAL_SETORIAL"] } },
      include: { servidor: { select: { id: true, nome: true } } },
      orderBy: [{ funcao: "asc" }, { substituto: "asc" }],
    }),
  ]);
  const souFiscal = acesso.funcoes.some((x) => x.startsWith("FISCAL_")) && etapa < ORDEM_STATUS.indexOf("PROVISORIO_ASSINADO");
  const geracaoAberta = etapa < ORDEM_STATUS.indexOf("DEFINITIVO_ASSINADO");
  const meuTrp = f.documentos.find((d) => d.tipoDocumento.codigo === "TRP" && d.responsavelId === acesso.usuario.servidorId);

  return (
    <>
      <p className="mb-2 text-sm">
        <Link href="/painel/contratos">Contratos</Link> / <Link href={`/painel/contratos/${id}`}>Contrato {f.contrato.numero}</Link>
      </p>
      <TituloPagina titulo={`Fiscalização de ${mesPorExtenso(f.competencia)}`} descricao={f.contrato.objeto} />

      <div className="flex flex-col gap-6">
        <section aria-labelledby="etapas" className="rounded-xl border border-borda bg-superficie p-5 sm:p-6">
          <h2 id="etapas" className="text-lg font-semibold tracking-tight">
            Etapas
          </h2>
          <ol className="mt-4 grid gap-2 sm:grid-cols-7">
            {ORDEM_STATUS.map((s, i) => (
              <li
                key={s}
                aria-current={i === etapa ? "step" : undefined}
                className={cn(
                  "flex items-start gap-2 rounded-lg border p-2 text-sm sm:flex-col",
                  i < etapa && "border-borda text-texto-suave",
                  i === etapa && "border-primaria bg-primaria-sutil font-medium",
                  i > etapa && "border-borda text-texto-suave",
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    "flex size-6 shrink-0 items-center justify-center rounded-full border text-xs tabular-nums",
                    i < etapa ? "border-sucesso bg-sucesso text-white" : i === etapa ? "border-primaria text-primaria" : "border-borda-controle",
                  )}
                >
                  {i < etapa ? <Check className="size-3.5" /> : i + 1}
                </span>
                <span>
                  {ROTULO_STATUS_FISC[s]}
                  {i < etapa && <span className="sr-only"> (concluída)</span>}
                  {i === etapa && <span className="sr-only"> (etapa atual)</span>}
                </span>
              </li>
            ))}
          </ol>
          <p className="mt-4">
            <span className="font-medium">Próximo passo:</span> {PROXIMO_PASSO[f.status]}
          </p>
          {(podeAvancar || podeVoltar) && (
            <div className="mt-4 flex flex-wrap gap-3">
              {podeAvancar && <BotaoStatus id={f.id} version={f.version} para={proximo} rotulo={`Avançar para “${ROTULO_STATUS_FISC[proximo]}”`} />}
              {podeVoltar && <BotaoStatus id={f.id} version={f.version} para={anterior} rotulo="Voltar uma etapa" variante="fantasma" />}
            </div>
          )}
          {proximo === "DEFINITIVO_ASSINADO" && !acesso.definitivo && (
            <p className="mt-3 text-sm text-texto-suave">O recebimento definitivo é registrado pelo gestor designado no contrato.</p>
          )}
        </section>

        <section aria-labelledby="notas" className="rounded-xl border border-borda bg-superficie p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 id="notas" className="text-lg font-semibold tracking-tight">
                Notas fiscais
              </h2>
              <p className="mt-1 text-sm text-texto-suave">Cada nota precisa ser conferida antes de avançar. Os valores são calculados pelo sistema.</p>
            </div>
            {acesso.editar && emRascunho && (
              <BotaoLink href={`${base}/notas/nova`} variante="secundario">
                <PenLine aria-hidden className="size-4" /> Digitar nota
              </BotaoLink>
            )}
          </div>
          {!emRascunho && acesso.editar && (
            <Aviso tipo="info" className="mt-4">
              As notas estão travadas. Para corrigir uma nota, volte a fiscalização até “Rascunho”.
            </Aviso>
          )}
          {f.notas.length === 0 ? (
            <p className="mt-5 text-texto-suave">Nenhuma nota registrada neste mês.</p>
          ) : (
            <div className="mt-5 overflow-x-auto">
              <table className="w-full text-sm">
                <caption className="sr-only">Notas de {mesPorExtenso(f.competencia)}</caption>
                <thead className="text-left text-texto-suave">
                  <tr>
                    <th scope="col" className="py-2 pr-3 font-medium">
                      Nota
                    </th>
                    <th scope="col" className="py-2 pr-3 font-medium">
                      Emissão
                    </th>
                    <th scope="col" className="py-2 pr-3 text-right font-medium">
                      Valor
                    </th>
                    <th scope="col" className="py-2 pr-3 text-right font-medium">
                      Glosa
                    </th>
                    <th scope="col" className="py-2 pr-3 text-right font-medium">
                      Líquido
                    </th>
                    <th scope="col" className="py-2 font-medium">
                      Situação
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-borda">
                  {totais.map(({ n, t }) => (
                    <tr key={n.id}>
                      <td className="py-2 pr-3">
                        <Link href={`${base}/notas/${n.id}`} className="font-medium">
                          Nº {n.numero}
                          {n.serie && `, série ${n.serie}`}
                        </Link>
                        <span className="block text-texto-suave">{ROTULO_INSTRUMENTO[n.tipoInstrumento]}</span>
                      </td>
                      <td className="py-2 pr-3 tabular-nums">{formatarDia(n.dataEmissao)}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{formatarReais(t.bruto + t.juros + t.multa)}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{t.glosa ? formatarReais(t.glosa) : "–"}</td>
                      <td className="py-2 pr-3 text-right tabular-nums font-medium">{formatarReais(t.liquido)}</td>
                      <td className="py-2">
                        <span
                          className={cn(
                            "inline-flex rounded-full px-2 py-0.5 text-xs font-medium",
                            n.status === "CONFIRMADA" ? "bg-sucesso-sutil text-sucesso" : "bg-alerta-sutil text-alerta",
                          )}
                        >
                          {ROTULO_STATUS_NOTA[n.status]}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
                {f.notas.length > 1 && (
                  <tfoot className="border-t border-borda-controle font-medium">
                    <tr>
                      <th scope="row" colSpan={2} className="py-2 pr-3 text-left">
                        Total
                      </th>
                      <td className="py-2 pr-3 text-right tabular-nums">{formatarReais(soma.bruto)}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{soma.glosa ? formatarReais(soma.glosa) : "–"}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{formatarReais(soma.liquido)}</td>
                      <td />
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          )}
          {acesso.editar && emRascunho && (
            <details className="group mt-5 rounded-lg border border-borda" open={f.notas.length === 0}>
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-4 font-medium text-primaria">
                <FileUp aria-hidden className="size-4" />
                Enviar notas (XML, PDF ou foto)
                <ChevronDown aria-hidden className="ml-auto size-4 transition-transform group-open:rotate-180 motion-reduce:transition-none" />
              </summary>
              <div className="border-t border-borda p-4">
                <EnvioNotas fiscalizacaoId={f.id} ia={iaDisponivel()} envioDireto={envioDiretoDisponivel()} limite={LIMITE_ARQUIVO_SERVIDOR} />
              </div>
            </details>
          )}
        </section>

        <section aria-labelledby="documentos" className="rounded-xl border border-borda bg-superficie p-5 sm:p-6">
          <h2 id="documentos" className="text-lg font-semibold tracking-tight">
            Documentos do mês
          </h2>
          <p className="mt-1 text-sm text-texto-suave">
            Os valores vêm das notas conferidas. Cada fiscal gera e aprova o seu Termo de Recebimento Provisório; o definitivo é do gestor do contrato.
          </p>
          <div className="mt-4">
            <BotaoLink href={`${base}/verificacao`} variante="secundario">
              <ListChecks aria-hidden className="size-4" /> {acesso.editar ? "Responder a Lista de Verificação" : "Ver a Lista de Verificação"}
            </BotaoLink>
          </div>
          {!docsLiberados ? (
            <p className="mt-4">Os documentos ficam disponíveis depois que as notas forem conferidas.</p>
          ) : (
            <div className="mt-4 flex flex-col gap-5">
              {f.documentos.length > 0 && (
                <ul className="divide-y divide-borda rounded-lg border border-borda">
                  {f.documentos.map((d) => (
                    <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                      <div>
                        <Link href={`${base}/documentos/${d.id}`} className="font-medium">
                          {d.tipoDocumento.nome}
                        </Link>
                        {d.responsavel && (
                          <span className="block text-sm text-texto-suave">
                            {d.responsavel.nome}
                            {d.funcao && `, ${ROTULO_FUNCAO[d.funcao].toLowerCase()}`}
                          </span>
                        )}
                      </div>
                      <span
                        className={cn(
                          "inline-flex rounded-full px-2 py-0.5 text-xs font-medium",
                          d.status === "APROVADO" ? "bg-sucesso-sutil text-sucesso" : "bg-alerta-sutil text-alerta",
                        )}
                      >
                        {d.status === "APROVADO" ? "Aprovado" : "Em revisão"}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {tipos.some((t) => t.codigo === "TRP") && fiscais.length > 0 && (
                <div>
                  <h3 className="font-medium">Termos de Recebimento Provisório</h3>
                  <ul className="mt-2 flex flex-col gap-1 text-sm">
                    {fiscais.map((r) => {
                      const d = f.documentos.find((x) => x.tipoDocumento.codigo === "TRP" && x.responsavelId === r.servidorId);
                      return (
                        <li key={r.id}>
                          {r.servidor.nome} ({ROTULO_FUNCAO[r.funcao].toLowerCase()}
                          {r.substituto ? ", substituto" : ""}): {d ? (d.status === "APROVADO" ? "aprovado" : "em revisão") : "ainda não gerado"}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
              {acesso.editar && tipos.length === 0 && (
                <Aviso tipo="alerta">Nenhum modelo de documento cadastrado. Peça à gestão de contratos para enviar os modelos.</Aviso>
              )}
              {acesso.editar && tipos.length > 0 && geracaoAberta && (
                <div className="flex flex-col gap-4">
                  <GerarDocumentosDoMes fiscalizacaoId={f.id} />
                  <div className="flex flex-wrap gap-3">
                    {tipos
                      .filter((t) => t.codigo !== "TRD" && (t.codigo !== "TRP" || souFiscal))
                      .map((t) => (
                        <BotaoGerar
                          key={t.id}
                          fiscalizacaoId={f.id}
                          codigo={t.codigo}
                          rotulo={t.codigo === "TRP" ? (meuTrp ? "Gerar meu termo provisório de novo" : "Gerar meu termo provisório") : `Gerar ${t.nome}`}
                        />
                      ))}
                    {acesso.definitivo && tipos.some((t) => t.codigo === "TRD") && (
                      <BotaoGerar fiscalizacaoId={f.id} codigo="TRD" rotulo="Gerar Termo de Recebimento Definitivo" />
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        <section aria-labelledby="historico" className="rounded-xl border border-borda bg-superficie p-5 sm:p-6">
          <h2 id="historico" className="text-lg font-semibold tracking-tight">
            Histórico
          </h2>
          <ol className="mt-4 flex flex-col gap-2 text-sm">
            {f.eventos.map((e) => (
              <li key={e.id} className="flex flex-wrap justify-between gap-2">
                <span>{e.descricao}</span>
                <time dateTime={e.createdAt.toISOString()} className="tabular-nums text-texto-suave">
                  {fmtHora.format(e.createdAt)}
                </time>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </>
  );
}
