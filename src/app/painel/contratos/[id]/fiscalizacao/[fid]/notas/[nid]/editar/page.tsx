import Link from "next/link";
import { TituloPagina } from "@/ui/components/titulo";
import { Aviso } from "@/ui/components/aviso";
import { exigirFiscalizacao } from "@/modules/contratos/fiscalizacao/acesso";
import { mesPorExtenso } from "@/modules/contratos/fiscalizacao/rotulos";
import { FormularioNota } from "../../../../formularios";
import { carregarFiscalizacao, dadosDaNota } from "../../dados";

export const metadata = { title: "Corrigir nota fiscal" };

export default async function EditarNota({ params }: PageProps<"/painel/contratos/[id]/fiscalizacao/[fid]/notas/[nid]/editar">) {
  const { id, fid, nid } = await params;
  await exigirFiscalizacao(id, "editar");
  const { f, itensContrato } = await carregarFiscalizacao(id, fid);
  const inicial = await dadosDaNota(fid, nid);
  const voltar = `/painel/contratos/${id}/fiscalizacao/${fid}/notas/${nid}`;
  return (
    <>
      <p className="mb-2 text-sm">
        <Link href={`/painel/contratos/${id}`}>Contrato {f.contrato.numero}</Link> /{" "}
        <Link href={`/painel/contratos/${id}/fiscalizacao/${fid}`}>{mesPorExtenso(f.competencia)}</Link> / <Link href={voltar}>Nota nº {inicial.numero}</Link>
      </p>
      <TituloPagina titulo={`Corrigir a nota nº ${inicial.numero}`} descricao="Ao salvar, a nota volta para “a conferir” e as glosas são recalculadas." />
      {f.status !== "RASCUNHO" ? (
        <Aviso tipo="info">As notas deste mês estão travadas. Volte a fiscalização para “Rascunho” para corrigir.</Aviso>
      ) : (
        <FormularioNota voltar={voltar} itensContrato={itensContrato} inicial={inicial} />
      )}
    </>
  );
}
