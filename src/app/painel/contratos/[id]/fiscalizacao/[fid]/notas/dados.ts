import { notFound } from "next/navigation";
import { db } from "@/core/db";
import { paraInput } from "@/modules/contratos/datas";
import { formatarCentavos } from "@/modules/contratos/fiscalizacao/calculos";
import type { DadosFormNota } from "../../formularios";

const decimal = (d: { toString(): string }) => Number(d.toString()).toString().replace(".", ",");
const valor = (c: number) => (c ? formatarCentavos(c) : "");

/** Fiscalização (do contrato da URL) e os itens ativos do contrato, para o formulário da nota. */
export async function carregarFiscalizacao(id: string, fid: string) {
  const f = await db.fiscalizacao.findFirst({
    where: { id: fid, contratoId: id },
    include: {
      contrato: {
        select: {
          numero: true,
          fornecedor: { select: { cnpj: true } },
          itens: { where: { ativo: true }, orderBy: { numero: "asc" } },
        },
      },
    },
  });
  if (!f) notFound();
  const itensContrato = f.contrato.itens.map((i) => ({
    id: i.id,
    rotulo: `Item ${i.numero}: ${i.descricao}`,
  }));
  return { f, itensContrato };
}

export async function dadosDaNota(fid: string, nid: string): Promise<DadosFormNota> {
  const n = await db.notaFiscal.findFirst({
    where: { id: nid, fiscalizacaoId: fid },
    include: { itens: { orderBy: { ordem: "asc" } }, retencoes: true },
  });
  if (!n) notFound();
  return {
    id: n.id,
    arquivoId: n.arquivoId ?? undefined,
    fiscalizacaoId: fid,
    tipoInstrumento: n.tipoInstrumento,
    numero: n.numero,
    serie: n.serie ?? "",
    chave: n.chave ?? "",
    dataEmissao: paraInput(n.dataEmissao),
    dataRecebimento: paraInput(n.dataRecebimento),
    dataAteste: paraInput(n.dataAteste),
    cnpjEmitente: n.cnpjEmitente,
    cnpjTomador: n.cnpjTomador ?? "",
    competencia: n.competencia ?? "",
    valorBruto: formatarCentavos(n.valorBruto),
    juros: valor(n.juros),
    multa: valor(n.multa),
    itens: n.itens.map((i) => ({
      descricao: i.descricao,
      unidade: i.unidade ?? "",
      quantidade: decimal(i.quantidade),
      valorUnitario: decimal(i.valorUnitario),
      valorTotal: formatarCentavos(i.valorTotal),
      contratoItemId: i.contratoItemId ?? "",
    })),
    retencoes: n.retencoes.map((r) => ({
      tipo: r.tipo,
      valor: formatarCentavos(r.valor),
    })),
  };
}
