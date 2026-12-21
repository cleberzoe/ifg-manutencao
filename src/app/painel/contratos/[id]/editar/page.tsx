import { notFound } from "next/navigation";
import { db } from "@/core/db";
import { exigirPermissao } from "@/core/auth/sessao";
import { TituloPagina } from "@/ui/components/titulo";
import { P } from "@/modules/contratos/permissoes";
import { paraInput } from "@/modules/contratos/datas";
import { FormularioContrato } from "../../formulario";
import { opcoesFornecedores } from "../../dados";

export const metadata = { title: "Editar contrato" };

const valor = (v: { toString(): string } | null) => (v ? Number(v.toString()).toLocaleString("pt-BR", { minimumFractionDigits: 2 }) : "");

export default async function EditarContrato({ params }: PageProps<"/painel/contratos/[id]/editar">) {
  await exigirPermissao(P.gerenciar);
  const { id } = await params;
  const c = await db.contrato.findUnique({ where: { id } });
  if (!c) notFound();
  return (
    <>
      <TituloPagina titulo={`Editar contrato ${c.numero}`} />
      <FormularioContrato
        fornecedores={await opcoesFornecedores()}
        inicial={{
          id: c.id,
          numero: c.numero,
          tipo: c.tipo,
          objeto: c.objeto,
          fornecedorId: c.fornecedorId ?? "",
          processo: c.processo ?? "",
          valorGlobal: valor(c.valorGlobal),
          valorMensal: valor(c.valorMensal),
          assinadoEm: paraInput(c.assinadoEm),
          vigenciaInicio: paraInput(c.vigenciaInicio),
          vigenciaFim: paraInput(c.vigenciaFim),
          prorrogavel: c.prorrogavel,
          vigenciaMaxima: paraInput(c.vigenciaMaxima),
          dataBase: paraInput(c.dataBase),
          indiceReajuste: c.indiceReajuste ?? "",
          situacao: c.situacao,
          tipoLista: c.tipoLista ?? "",
          prazoPagamentoDias: c.prazoPagamentoDias ? String(c.prazoPagamentoDias) : "",
          observacoes: c.observacoes ?? "",
        }}
      />
    </>
  );
}
