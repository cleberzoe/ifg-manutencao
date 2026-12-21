import Link from "next/link";
import { TituloPagina } from "@/ui/components/titulo";
import { Aviso } from "@/ui/components/aviso";
import { exigirFiscalizacao } from "@/modules/contratos/fiscalizacao/acesso";
import { mesPorExtenso } from "@/modules/contratos/fiscalizacao/rotulos";
import { FormularioNota } from "../../../formularios";
import { carregarFiscalizacao } from "../dados";
import { VisualizadorArquivo } from "../../../visualizador";
import { db } from "@/core/db";

export const metadata = { title: "Digitar nota fiscal" };

export default async function NovaNota({ params, searchParams }: PageProps<"/painel/contratos/[id]/fiscalizacao/[fid]/notas/nova">) {
  const { id, fid } = await params;
  const sp = await searchParams;
  await exigirFiscalizacao(id, "editar");
  const { f, itensContrato } = await carregarFiscalizacao(id, fid);
  const voltar = `/painel/contratos/${id}/fiscalizacao/${fid}`;
  // PDF ou foto enviado antes: fica ao lado do formulário
  const anexo =
    typeof sp.arquivo === "string"
      ? await db.anexo.findFirst({
          where: {
            id: sp.arquivo,
            entidade: "contratos.fiscalizacao",
            entidadeId: fid,
          },
          select: { id: true, mime: true, nomeOriginal: true },
        })
      : null;
  const aviso = typeof sp.aviso === "string" ? sp.aviso.slice(0, 300) : null;
  return (
    <>
      <p className="mb-2 text-sm">
        <Link href={`/painel/contratos/${id}`}>Contrato {f.contrato.numero}</Link> / <Link href={voltar}>{mesPorExtenso(f.competencia)}</Link>
      </p>
      <TituloPagina titulo="Digitar nota fiscal" descricao="Use quando não houver XML. Confira cada campo com o documento." />
      {f.status !== "RASCUNHO" ? (
        <Aviso tipo="info">As notas deste mês estão travadas. Volte a fiscalização para “Rascunho” para incluir outra nota.</Aviso>
      ) : (
        <div className={anexo ? "grid gap-8 lg:grid-cols-2" : undefined}>
          {anexo && <VisualizadorArquivo anexoId={anexo.id} mime={anexo.mime} nome={anexo.nomeOriginal} />}
          <div className="flex flex-col gap-6">
            {aviso && <Aviso tipo="alerta">{aviso}</Aviso>}
            <FormularioNota
              voltar={voltar}
              itensContrato={itensContrato}
              inicial={{
                fiscalizacaoId: f.id,
                arquivoId: anexo?.id,
                tipoInstrumento: "NFSE",
                numero: "",
                serie: "",
                chave: "",
                dataEmissao: "",
                dataRecebimento: "",
                dataAteste: "",
                cnpjEmitente: f.contrato.fornecedor?.cnpj ?? "",
                cnpjTomador: "",
                competencia: f.competencia,
                valorBruto: "",
                juros: "",
                multa: "",
                itens: [],
                retencoes: [],
              }}
            />
          </div>
        </div>
      )}
    </>
  );
}
