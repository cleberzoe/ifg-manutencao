import Link from "next/link";
import { notFound } from "next/navigation";
import { Trash2 } from "lucide-react";
import { db } from "@/core/db";
import { TituloPagina } from "@/ui/components/titulo";
import { Botao } from "@/ui/components/botao";
import { Aviso } from "@/ui/components/aviso";
import { exigirFiscalizacao } from "@/modules/contratos/fiscalizacao/acesso";
import { ORDEM_STATUS, mesPorExtenso } from "@/modules/contratos/fiscalizacao/rotulos";
import { iaDisponivel } from "@/modules/contratos/fiscalizacao/ia/cliente";
import { LIMITE_ARQUIVO_SERVIDOR, envioDiretoDisponivel } from "@/modules/contratos/fiscalizacao/servico";
import { ENTIDADE_VERIFICACAO, iniciarLista } from "@/modules/contratos/fiscalizacao/documentos/verificacao";
import { P } from "@/modules/contratos/permissoes";
import { removerVerificacaoAcao } from "../../../../acoes-documentos";
import { BotaoConferir, EnvioVerificacao, FormularioLista } from "../../verificacao";

/** Conferência com IA: um documento por chamada, até ~3 min. */
export const maxDuration = 300;

export async function generateMetadata({ params }: PageProps<"/painel/contratos/[id]/fiscalizacao/[fid]/verificacao">) {
  const { fid } = await params;
  const f = await db.fiscalizacao.findUnique({ where: { id: fid }, select: { competencia: true } });
  return { title: f ? `Lista de Verificação de ${mesPorExtenso(f.competencia)}` : "Lista de Verificação" };
}

export default async function PaginaVerificacao({ params }: PageProps<"/painel/contratos/[id]/fiscalizacao/[fid]/verificacao">) {
  const { id, fid } = await params;
  const acesso = await exigirFiscalizacao(id, "ver");
  const f = await db.fiscalizacao.findFirst({ where: { id: fid, contratoId: id }, include: { contrato: { select: { numero: true } } } });
  if (!f) notFound();
  if (acesso.editar) await iniciarLista(f.id, acesso.usuario.id);
  const [itens, anexos] = await Promise.all([
    db.respostaVerificacao.findMany({ where: { fiscalizacaoId: f.id }, orderBy: { ordem: "asc" } }),
    db.anexo.findMany({ where: { entidade: ENTIDADE_VERIFICACAO, entidadeId: f.id }, orderBy: { createdAt: "asc" } }),
  ]);
  const aberta = acesso.editar && ORDEM_STATUS.indexOf(f.status) < ORDEM_STATUS.indexOf("PROVISORIO_ASSINADO");
  const ia = iaDisponivel() && acesso.usuario.pode(P.iaUsar);
  const nomes = new Map(anexos.map((a) => [a.id, a.nomeOriginal ?? "documento"]));
  const base = `/painel/contratos/${id}/fiscalizacao/${fid}`;
  const respondidos = itens.filter((i) => i.resposta).length;

  return (
    <>
      <p className="mb-2 text-sm">
        <Link href="/painel/contratos">Contratos</Link> / <Link href={`/painel/contratos/${id}`}>Contrato {f.contrato.numero}</Link> /{" "}
        <Link href={base}>Fiscalização de {mesPorExtenso(f.competencia)}</Link>
      </p>
      <TituloPagina
        titulo="Lista de Verificação"
        descricao={`${respondidos} de ${itens.length} itens respondidos.${ia ? " A IA sugere a partir dos documentos enviados, sempre com a página de origem; quem decide é o fiscal." : ""}`}
      />
      <div className="flex flex-col gap-6">
        {!aberta && acesso.editar && <Aviso tipo="info">O recebimento provisório já foi registrado: a lista está fechada.</Aviso>}
        <section aria-labelledby="docs" className="rounded-xl border border-borda bg-superficie p-5 sm:p-6">
          <h2 id="docs" className="text-lg font-semibold tracking-tight">
            Documentos enviados
          </h2>
          {anexos.length === 0 ? (
            <p className="mt-2 text-texto-suave">Nenhum documento enviado neste mês.</p>
          ) : (
            <ul className="mt-3 divide-y divide-borda">
              {anexos.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <a href={`/api/arquivos/${a.id}`} target="_blank" rel="noopener">
                    {a.nomeOriginal}
                    <span className="sr-only"> (abre em nova aba)</span>
                  </a>
                  {aberta && (
                    <span className="flex flex-wrap items-start gap-2">
                      {ia && <BotaoConferir anexoId={a.id} nome={a.nomeOriginal ?? "documento"} />}
                      <form action={removerVerificacaoAcao}>
                        <input type="hidden" name="anexoId" value={a.id} />
                        <Botao type="submit" variante="fantasma" aria-label={`Remover ${a.nomeOriginal}`}>
                          <Trash2 aria-hidden className="size-4" />
                        </Botao>
                      </form>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
          {aberta && (
            <div className="mt-5 border-t border-borda pt-5">
              <EnvioVerificacao fiscalizacaoId={f.id} ia={ia} envioDireto={envioDiretoDisponivel()} limite={LIMITE_ARQUIVO_SERVIDOR} />
            </div>
          )}
        </section>

        <section aria-labelledby="itens" className="rounded-xl border border-borda bg-superficie p-5 sm:p-6">
          <h2 id="itens" className="mb-4 text-lg font-semibold tracking-tight">
            Itens a verificar
          </h2>
          {itens.length === 0 ? (
            <p className="text-texto-suave">A lista deste mês ainda não foi aberta por um fiscal.</p>
          ) : (
            <FormularioLista
              fiscalizacaoId={f.id}
              aberta={aberta}
              itens={itens.map((i) => ({
                id: i.id,
                ordem: i.ordem,
                pergunta: i.pergunta,
                documento: i.documento,
                obrigatorio: i.obrigatorio,
                sugestao: i.sugestao,
                sugestaoObservacao: i.sugestaoObservacao,
                fonte:
                  i.fonteAnexoId && i.fontePagina && nomes.has(i.fonteAnexoId)
                    ? { nome: nomes.get(i.fonteAnexoId)!, href: `/api/arquivos/${i.fonteAnexoId}`, pagina: i.fontePagina, trecho: i.fonteTrecho ?? "" }
                    : null,
                resposta: i.resposta,
                observacao: i.observacao,
              }))}
            />
          )}
        </section>
      </div>
    </>
  );
}
