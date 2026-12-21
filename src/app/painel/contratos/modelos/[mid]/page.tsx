import Link from "next/link";
import { notFound } from "next/navigation";
import { Download } from "lucide-react";
import { db } from "@/core/db";
import { exigirPermissao } from "@/core/auth/sessao";
import { TituloPagina } from "@/ui/components/titulo";
import { Aviso } from "@/ui/components/aviso";
import { Botao } from "@/ui/components/botao";
import { P } from "@/modules/contratos/permissoes";
import { ROTULO_TIPO } from "@/modules/contratos/rotulos";
import { marcadoresDesconhecidos } from "@/modules/contratos/fiscalizacao/documentos/campos";
import { CAMPOS_MARCAVEIS } from "@/modules/contratos/fiscalizacao/ia/marcacao";
import { paragrafosDaVersao } from "@/modules/contratos/fiscalizacao/documentos/servico";
import { iaDisponivel } from "@/modules/contratos/fiscalizacao/ia/cliente";
import { ativarModeloAcao } from "../../acoes-documentos";
import { EditorItensLista, FormularioVersao, Marcacao } from "../formularios";
import { itensVerificacaoPadrao } from "@/modules/contratos/fiscalizacao/documentos/lista-padrao";

/** Sugestão de marcadores com IA: até ~1 min. */
export const maxDuration = 120;

const fmtHora = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });

export async function generateMetadata({ params }: PageProps<"/painel/contratos/modelos/[mid]">) {
  const { mid } = await params;
  const m = await db.modeloDocumento.findUnique({ where: { id: mid }, select: { nome: true } });
  return { title: m ? `Modelo: ${m.nome}` : "Modelo" };
}

export default async function PaginaModelo({ params, searchParams }: PageProps<"/painel/contratos/modelos/[mid]">) {
  const u = await exigirPermissao(P.modeloGerenciar);
  const { mid } = await params;
  const { enviado } = await searchParams;
  const m = await db.modeloDocumento.findUnique({
    where: { id: mid },
    include: { tipoDocumento: true, contrato: { select: { numero: true } }, itensVerificacao: { orderBy: { ordem: "asc" } }, versoes: { orderBy: { numero: "desc" } }, _count: { select: { versoes: true } } },
  });
  if (!m) notFound();
  const atual = m.versoes[0];
  const desconhecidos = atual ? marcadoresDesconhecidos(atual.marcadores) : [];
  const paragrafos = atual ? (await paragrafosDaVersao(atual.id)).filter((p) => p.trim()) : [];
  const escopo = m.escopo === "CONTRATO" ? `o contrato ${m.contrato?.numero}` : m.escopo === "TIPO_CONTRATO" && m.tipoContrato ? ROTULO_TIPO[m.tipoContrato].toLowerCase() : "todos os contratos";

  return (
    <>
      <p className="mb-2 text-sm">
        <Link href="/painel/contratos/modelos">Modelos de documentos</Link>
      </p>
      <TituloPagina titulo={m.nome} descricao={`${m.tipoDocumento.nome}. Vale para ${escopo}.`} />
      <div className="flex flex-col gap-6">
        {enviado && atual && (
          <Aviso tipo="sucesso">
            Modelo enviado.{" "}
            {atual.marcadores.length === 0 ? "O documento não tem marcadores: indique abaixo os trechos que mudam a cada mês." : `${atual.marcadores.length} marcadores encontrados.`}
          </Aviso>
        )}
        {desconhecidos.length > 0 && (
          <Aviso tipo="alerta" titulo="Marcadores desconhecidos">
            O sistema não sabe preencher: {desconhecidos.map((d) => `{{${d}}}`).join(", ")}. Corrija o nome no Word (veja a lista de campos) e envie uma nova versão.
          </Aviso>
        )}

        <section aria-labelledby="versao-atual" className="rounded-xl border border-borda bg-superficie p-5 sm:p-6">
          <h2 id="versao-atual" className="text-lg font-semibold tracking-tight">
            Versão {atual?.numero} {m.ativo ? "(em uso)" : "(modelo desativado)"}
          </h2>
          {atual && (
            <>
              <p className="mt-2 text-sm">
                Marcadores: {atual.marcadores.length ? atual.marcadores.map((x) => <code key={x} className="mr-2">{`{{${x}}}`}</code>) : "nenhum"}
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-4">
                <a href={`/api/arquivos/${atual.arquivoId}`} className="inline-flex min-h-11 items-center gap-2 font-medium">
                  <Download aria-hidden className="size-4" /> Baixar versão {atual.numero}
                </a>
                <form action={ativarModeloAcao}>
                  <input type="hidden" name="modeloId" value={m.id} />
                  <input type="hidden" name="ativo" value={m.ativo ? "0" : "1"} />
                  <Botao type="submit" variante="fantasma">
                    {m.ativo ? "Desativar modelo" : "Voltar a usar este modelo"}
                  </Botao>
                </form>
              </div>
            </>
          )}
        </section>

        {atual && (
          <section aria-labelledby="marcar" className="@container rounded-xl border border-borda bg-superficie p-5 sm:p-6">
            <h2 id="marcar" className="text-lg font-semibold tracking-tight">
              Marcar trechos variáveis
            </h2>
            <p className="mt-1 mb-4 text-sm text-texto-suave">
              Para usar um documento real de um mês anterior: indique os trechos que mudam (valores, datas, mês, nomes) e o campo de cada um. O sistema grava uma versão nova
              com os marcadores e guarda os textos originais para conferir que nenhum deles apareça nos documentos gerados.
            </p>
            <Marcacao
              modeloId={m.id}
              versaoId={atual.id}
              campos={CAMPOS_MARCAVEIS.map((c) => ({ valor: c.chave, rotulo: c.descricao }))}
              iaLigada={iaDisponivel() && u.pode(P.iaUsar)}
            />
            <details className="mt-5 rounded-lg border border-borda">
              <summary className="flex min-h-11 cursor-pointer items-center px-4 font-medium">Ver o texto da versão {atual.numero}</summary>
              <div className="max-h-96 overflow-y-auto border-t border-borda p-4 text-sm leading-relaxed">
                {paragrafos.map((p, i) => (
                  <p key={i} className="mb-2">
                    {p}
                  </p>
                ))}
              </div>
            </details>
          </section>
        )}

        {m.tipoDocumento.codigo === "LISTA_VERIFICACAO" && (
          <section aria-labelledby="itens" className="@container rounded-xl border border-borda bg-superficie p-5 sm:p-6">
            <h2 id="itens" className="text-lg font-semibold tracking-tight">
              Itens a verificar
            </h2>
            <p className="mt-1 mb-4 text-sm text-texto-suave">
              {m.itensVerificacao.length
                ? "Cada mês copia estes itens quando a lista é aberta. Mudanças valem para os meses abertos daqui em diante."
                : "Este modelo ainda não tem itens próprios: os meses usam a lista padrão do tipo de contrato, mostrada abaixo. Ajuste e salve para usar a sua."}
            </p>
            <EditorItensLista
              modeloId={m.id}
              itens={(m.itensVerificacao.length
                ? m.itensVerificacao
                : itensVerificacaoPadrao(m.tipoContrato ?? "SERVICO_CONTINUO")
              ).map((i) => ({ pergunta: i.pergunta, documento: i.documento ?? "", obrigatorio: i.obrigatorio }))}
            />
          </section>
        )}

        <section aria-labelledby="nova-versao" className="rounded-xl border border-borda bg-superficie p-5 sm:p-6">
          <h2 id="nova-versao" className="mb-4 text-lg font-semibold tracking-tight">
            Enviar nova versão
          </h2>
          <p className="mb-4 text-sm text-texto-suave">Documentos já gerados continuam com a versão que usaram.</p>
          <FormularioVersao modeloId={m.id} />
        </section>

        <section aria-labelledby="versoes" className="rounded-xl border border-borda bg-superficie p-5 sm:p-6">
          <h2 id="versoes" className="text-lg font-semibold tracking-tight">
            Versões ({m._count.versoes})
          </h2>
          <ol className="mt-3 flex flex-col gap-2 text-sm">
            {m.versoes.map((v) => (
              <li key={v.id} className="flex flex-wrap justify-between gap-2">
                <span>
                  <a href={`/api/arquivos/${v.arquivoId}`}>Versão {v.numero}</a>
                  {v.observacao && `: ${v.observacao}`}
                </span>
                <time dateTime={v.createdAt.toISOString()} className="tabular-nums text-texto-suave">
                  {fmtHora.format(v.createdAt)}
                </time>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </>
  );
}
