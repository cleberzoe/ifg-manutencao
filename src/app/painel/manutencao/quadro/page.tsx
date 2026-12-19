import { db } from "@/core/db";
import { exigirPermissao } from "@/core/auth/sessao";
import { TituloPagina } from "@/ui/components/titulo";
import { P } from "@/modules/manutencao/permissoes";
import { destinosPermitidos, STATUS_ABERTOS } from "@/modules/manutencao/regras";
import { incluirLista } from "@/modules/manutencao/servicos/chamados";
import { paraLinhas } from "@/modules/manutencao/ui/dados-lista";
import { Quadro } from "@/modules/manutencao/ui/quadro";

export const metadata = { title: "Quadro" };

export default async function PaginaQuadro() {
  const u = await exigirPermissao(P.chamadoVer);
  const chamados = await db.chamado.findMany({
    where: { OR: [{ status: { in: STATUS_ABERTOS } }, { status: "CONCLUIDO", concluidoEm: { gte: new Date(Date.now() - 7 * 86_400_000) } }] },
    include: incluirLista,
    orderBy: [{ prioridade: "desc" }, { createdAt: "asc" }],
    take: 400,
  });
  const linhas = await paraLinhas(chamados);
  const cartoes = linhas.map((l, i) => ({ ...l, version: chamados[i]!.version, destinos: destinosPermitidos(l.status, u.pode) }));
  return (
    <>
      <TituloPagina titulo="Quadro" descricao="Chamados abertos por status e os concluídos nos últimos 7 dias." />
      <Quadro cartoes={cartoes} />
    </>
  );
}
