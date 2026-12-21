import Link from "next/link";
import { notFound } from "next/navigation";
import { Download } from "lucide-react";
import { db } from "@/core/db";
import { TituloPagina } from "@/ui/components/titulo";
import { Aviso } from "@/ui/components/aviso";
import { exigirFiscalizacao } from "@/modules/contratos/fiscalizacao/acesso";
import { mesPorExtenso } from "@/modules/contratos/fiscalizacao/rotulos";
import { ROTULO_FUNCAO } from "@/modules/contratos/rotulos";
import { CAMPOS } from "@/modules/contratos/fiscalizacao/documentos/campos";
import { lerAnexo, lerTextos, podeAprovar, type Verificacao } from "@/modules/contratos/fiscalizacao/documentos/servico";
import { CSS_DOCUMENTO, htmlDoDocumento, semDestaque, textoDoHtml } from "@/modules/contratos/fiscalizacao/documentos/html";
import { iaDisponivel } from "@/modules/contratos/fiscalizacao/ia/cliente";
import { P } from "@/modules/contratos/permissoes";
import { BotaoAprovar, BotaoImprimir, CopiarParaSuap, FormularioTextos } from "../../../documentos";

/** Sugestão de textos com IA: até ~1 min. */
export const maxDuration = 120;

const fmtHora = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });

async function carregar(id: string, fid: string, did: string) {
  const d = await db.documentoGerado.findFirst({
    where: { id: did, fiscalizacaoId: fid, fiscalizacao: { contratoId: id } },
    include: {
      tipoDocumento: true,
      responsavel: { select: { nome: true } },
      versao: { select: { numero: true, modelo: { select: { nome: true } } } },
      fiscalizacao: { select: { competencia: true, contrato: { select: { numero: true } } } },
    },
  });
  if (!d?.arquivoId) notFound();
  return { ...d, arquivoId: d.arquivoId };
}

export async function generateMetadata({ params }: PageProps<"/painel/contratos/[id]/fiscalizacao/[fid]/documentos/[did]">) {
  const { did } = await params;
  const d = await db.documentoGerado.findUnique({ where: { id: did }, select: { tipoDocumento: { select: { nome: true } }, fiscalizacao: { select: { competencia: true } } } });
  return { title: d ? `${d.tipoDocumento.nome}, ${mesPorExtenso(d.fiscalizacao.competencia)}` : "Documento" };
}

export default async function PaginaDocumento({ params }: PageProps<"/painel/contratos/[id]/fiscalizacao/[fid]/documentos/[did]">) {
  const { id, fid, did } = await params;
  const acesso = await exigirFiscalizacao(id, "ver");
  const d = await carregar(id, fid, did);
  const { textos, ia } = lerTextos(d.textos);
  const html = await htmlDoDocumento(await lerAnexo(d.arquivoId), ia.map((k) => textos[k] ?? ""));
  const limpo = semDestaque(html);
  const verificacoes = d.verificacoes as unknown as Verificacao[];
  const erros = verificacoes.filter((v) => v.nivel === "erro");
  const responde = acesso.editar && podeAprovar(d, acesso);
  const aprovado = d.status === "APROVADO";
  const base = `/painel/contratos/${id}/fiscalizacao/${fid}`;
  const campos = CAMPOS.filter((c) => c.texto).map((c) => ({ chave: c.chave, rotulo: c.descricao.replace(/ \(.*\)$/, ""), valor: textos[c.chave] ?? "", ia: ia.includes(c.chave) }));

  return (
    <>
      <style>{CSS_DOCUMENTO}</style>
      <p className="mb-2 text-sm">
        <Link href="/painel/contratos">Contratos</Link> / <Link href={`/painel/contratos/${id}`}>Contrato {d.fiscalizacao.contrato.numero}</Link> /{" "}
        <Link href={base}>Fiscalização de {mesPorExtenso(d.fiscalizacao.competencia)}</Link>
      </p>
      <TituloPagina
        titulo={d.tipoDocumento.nome}
        descricao={`${d.responsavel ? `${d.responsavel.nome}${d.funcao ? `, ${ROTULO_FUNCAO[d.funcao].toLowerCase()}` : ""}. ` : ""}Modelo “${d.versao.modelo.nome}”, versão ${d.versao.numero}.`}
      />

      <div className="grid gap-6 @container lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section aria-labelledby="previa" className="min-w-0 rounded-xl border border-borda bg-superficie p-4 sm:p-6">
          <h2 id="previa" className="sr-only">
            Documento
          </h2>
          {ia.length > 0 && (
            <p className="mb-3 text-sm text-texto-suave">
              Trechos com fundo azul e borda tracejada foram sugeridos pela IA e ainda não foram editados.
            </p>
          )}
          <div className="overflow-x-auto rounded-lg border border-borda bg-white p-6 text-black sm:p-10">
            <div className="documento" dangerouslySetInnerHTML={{ __html: html }} />
          </div>
        </section>

        <div className="flex flex-col gap-6">
          <section aria-labelledby="situacao" className="rounded-xl border border-borda bg-superficie p-5">
            <h2 id="situacao" className="text-lg font-semibold tracking-tight">
              {aprovado ? "Aprovado" : "Em revisão"}
            </h2>
            {aprovado && d.aprovadoEm && <p className="mt-1 text-sm text-texto-suave">Aprovado em {fmtHora.format(d.aprovadoEm)}.</p>}
            {verificacoes.length === 0 ? (
              <Aviso tipo="sucesso" className="mt-3">
                Conferências sem pendências: valores, mês de referência e marcadores conferem.
              </Aviso>
            ) : (
              <ul className="mt-3 flex flex-col gap-2">
                {verificacoes.map((v, i) => (
                  <li key={i}>
                    <Aviso tipo={v.nivel === "erro" ? "erro" : "alerta"}>{v.mensagem}</Aviso>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-4 flex flex-col gap-3">
              {responde && <BotaoAprovar documentoId={d.id} aprovar={!aprovado} bloqueado={!aprovado && erros.length > 0} />}
              {!responde && acesso.editar && <p className="text-sm text-texto-suave">Só quem responde por este documento pode editá-lo e aprová-lo.</p>}
              <a href={`/api/arquivos/${d.arquivoId}`} className="inline-flex min-h-11 items-center gap-2 font-medium">
                <Download aria-hidden className="size-4" /> Baixar em Word (.docx)
              </a>
              <BotaoImprimir href={`/api/contratos/documentos/${d.id}/imprimir`} />
              <CopiarParaSuap html={limpo} texto={textoDoHtml(limpo)} />
            </div>
          </section>

          {responde && !aprovado && (
            <section aria-labelledby="textos" className="rounded-xl border border-borda bg-superficie p-5">
              <h2 id="textos" className="text-lg font-semibold tracking-tight">
                Textos do documento
              </h2>
              <p className="mt-1 mb-4 text-sm text-texto-suave">Os valores vêm das notas; aqui você escreve só o que é texto.</p>
              <FormularioTextos documentoId={d.id} campos={campos} iaLigada={iaDisponivel() && acesso.usuario.pode(P.iaUsar)} />
            </section>
          )}
        </div>
      </div>
    </>
  );
}
