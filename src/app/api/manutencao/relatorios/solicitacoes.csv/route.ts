import { db } from "@/core/db";
import { usuarioAtual } from "@/core/auth/sessao";
import { auditar } from "@/core/auditoria";
import { formatarDataHora } from "@/core/util";
import { P } from "@/modules/manutencao/permissoes";
import { ROTULO_SOLICITACAO } from "@/modules/manutencao/materiais";
import { paraCsv } from "@/modules/manutencao/indicadores";
import { lerFiltroRelatorio } from "@/modules/manutencao/servicos/relatorios";
import { chaveDia } from "@/modules/manutencao/datas";

const URGENCIA = { NORMAL: "Normal", ALTA: "Alta", URGENTE: "Urgente" } as const;

/** CSV das solicitações de material (uma linha por item), enviadas no período (?de=..&ate=..; padrão 30 dias). */
export async function GET(req: Request) {
  const u = await usuarioAtual();
  if (!u?.pode(P.materialAprovar)) return new Response("Sem acesso", { status: 403 });
  const url = new URL(req.url);
  const sp = Object.fromEntries(url.searchParams);
  const f = lerFiltroRelatorio(sp);
  const todas = sp.periodo === "todas";
  const sols = await db.solicitacaoMaterial.findMany({
    where: { status: { not: "RASCUNHO" }, ...(todas ? {} : { enviadaEm: { gte: f.de, lte: f.ate } }) },
    orderBy: { enviadaEm: "asc" },
    include: { itens: { orderBy: { ordem: "asc" } } },
    take: 5_000,
  });
  const pessoas = new Map(
    (await db.usuario.findMany({ where: { id: { in: [...new Set(sols.map((s) => s.solicitanteId))] } }, select: { id: true, nome: true } })).map((p) => [p.id, p.nome]),
  );
  const num = (v: { toString(): string } | null) => (v == null ? null : v.toString().replace(".", ","));
  const csv = paraCsv(
    ["Número", "Enviada em", "Situação", "Urgência", "Solicitante", "Item", "Quantidade", "Unidade", "Valor unitário estimado", "CATMAT/CATSER", "Natureza de despesa", "Justificativa"],
    sols.flatMap((s) =>
      s.itens.map((i) => [
        s.numero,
        s.enviadaEm && formatarDataHora(s.enviadaEm),
        ROTULO_SOLICITACAO[s.status],
        URGENCIA[s.urgencia],
        pessoas.get(s.solicitanteId),
        i.descricao,
        num(i.quantidade),
        i.unidade,
        num(i.valorEstimado),
        i.codigoCatmat,
        i.naturezaDespesa,
        s.justificativa,
      ]),
    ),
  );
  await auditar({ usuarioId: u.id, acao: "exportar", entidade: "manutencao.solicitacao", dados: { formato: "csv", linhas: sols.length } });
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="solicitacoes-material-${chaveDia(new Date())}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
