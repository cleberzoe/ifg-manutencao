import Link from "next/link";
import { TituloPagina } from "@/ui/components/titulo";
import { Aviso } from "@/ui/components/aviso";
import { exigirFiscalizacao } from "@/modules/contratos/fiscalizacao/acesso";
import { mesPorExtenso } from "@/modules/contratos/fiscalizacao/rotulos";
import { FormularioNota } from "../../../formularios";
import { carregarFiscalizacao } from "../dados";

export const metadata = { title: "Digitar nota fiscal" };

export default async function NovaNota({ params }: PageProps<"/painel/contratos/[id]/fiscalizacao/[fid]/notas/nova">) {
  const { id, fid } = await params;
  await exigirFiscalizacao(id, "editar");
  const { f, itensContrato } = await carregarFiscalizacao(id, fid);
  const voltar = `/painel/contratos/${id}/fiscalizacao/${fid}`;
  return (
    <>
      <p className="mb-2 text-sm">
        <Link href={`/painel/contratos/${id}`}>Contrato {f.contrato.numero}</Link> / <Link href={voltar}>{mesPorExtenso(f.competencia)}</Link>
      </p>
      <TituloPagina titulo="Digitar nota fiscal" descricao="Use quando não houver XML. Confira cada campo com o documento." />
      {f.status !== "RASCUNHO" ? (
        <Aviso tipo="info">As notas deste mês estão travadas. Volte a fiscalização para “Rascunho” para incluir outra nota.</Aviso>
      ) : (
        <FormularioNota
          voltar={voltar}
          itensContrato={itensContrato}
          inicial={{
            fiscalizacaoId: f.id,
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
      )}
    </>
  );
}
