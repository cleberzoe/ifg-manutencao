import { notFound } from "next/navigation";
import { db } from "@/core/db";
import { exigirPermissao } from "@/core/auth/sessao";
import { descendentesDe, planejarCopia, ROTULO_TIPO, sugerirCodigo } from "@/core/locais/servico";
import { TituloPagina } from "@/ui/components/titulo";
import { FormularioDuplicar } from "./formulario";

export const metadata = { title: "Duplicar local" };

export default async function DuplicarLocal({ params }: PageProps<"/painel/admin/locais/[id]/duplicar">) {
  await exigirPermissao("core.local.gerenciar");
  const { id } = await params;
  const l = await db.local.findUnique({ where: { id } });
  if (!l) notFound();
  const usados = new Set((await db.local.findMany({ select: { codigo: true } })).map((x) => x.codigo));
  const dentro = await descendentesDe(l.id);
  const codigo = sugerirCodigo(l.codigo, usados);
  const nome = `${l.nome} (cópia)`;
  const exemplos = planejarCopia(l, dentro, { nome, codigo }, usados)
    .slice(1, 3)
    .map((p) => `${dentro.find((d) => d.id === p.origemId)?.codigo} vira ${p.codigo}`);
  return (
    <>
      <TituloPagina
        titulo={`Duplicar: ${l.nome}`}
        descricao={`A cópia fica no mesmo lugar que o original, com o mesmo tipo (${ROTULO_TIPO[l.tipo].toLowerCase()}), responsável e observações. Chamados e histórico não são copiados.`}
      />
      <FormularioDuplicar origemId={l.id} nome={nome} codigo={codigo} qtdDentro={dentro.length} exemplos={exemplos} />
    </>
  );
}
