import { db } from "@/core/db";
import { usuarioAtual } from "@/core/auth/sessao";
import { auditar } from "@/core/auditoria";
import { formatarDataHora } from "@/core/util";
import { achatarArvore, arvoreDeLocais } from "@/core/locais/servico";
import { P } from "@/modules/manutencao/permissoes";
import { ROTULO_PRIORIDADE, ROTULO_STATUS } from "@/modules/manutencao/regras";
import { paraCsv } from "@/modules/manutencao/indicadores";
import { whereChamados } from "@/modules/manutencao/servicos/chamados";
import { lerFiltro } from "@/modules/manutencao/servicos/filtros";
import { chaveDia } from "@/modules/manutencao/datas";

/** CSV dos chamados com os mesmos filtros da lista (?status=..&local=..&de=..&ate=..). Sem dados pessoais de quem avisou. */
export async function GET(req: Request) {
  const u = await usuarioAtual();
  if (!u?.pode(P.relatorioVer)) return new Response("Sem acesso", { status: 403 });
  const url = new URL(req.url);
  const sp = Object.fromEntries([...new Set(url.searchParams.keys())].map((k) => [k, url.searchParams.getAll(k).join(",")]));
  const filtro = lerFiltro(sp, u.id);
  const [chamados, locais] = await Promise.all([
    db.chamado.findMany({
      where: await whereChamados(filtro),
      orderBy: { createdAt: "asc" },
      take: 20_000,
      include: {
        categoria: { select: { nome: true } },
        avaliacao: { select: { nota: true } },
        atribuicoes: { where: { ativa: true }, select: { equipe: true, usuarioId: true, fornecedorId: true } },
      },
    }),
    arvoreDeLocais(),
  ]);
  const ids = (k: "usuarioId" | "fornecedorId") => [...new Set(chamados.flatMap((c) => c.atribuicoes.map((a) => a[k]).filter((x): x is string => !!x)))];
  const [usuarios, fornecedores] = await Promise.all([
    db.usuario.findMany({ where: { id: { in: ids("usuarioId") } }, select: { id: true, nome: true } }),
    db.fornecedor.findMany({ where: { id: { in: ids("fornecedorId") } }, select: { id: true, razaoSocial: true, nomeFantasia: true } }),
  ]);
  const nomes = new Map([...usuarios.map((x) => [x.id, x.nome] as const), ...fornecedores.map((x) => [x.id, x.nomeFantasia ?? x.razaoSocial] as const)]);
  const caminho = new Map(achatarArvore(locais).map((l) => [l.id, l.caminho]));
  const csv = paraCsv(
    ["Protocolo", "Recebido em", "Situação", "Prioridade", "Categoria", "Local", "Descrição", "Prazo", "Concluído em", "Responsáveis", "Avaliação (1 a 5)"],
    chamados.map((c) => [
      c.protocolo,
      formatarDataHora(c.createdAt),
      ROTULO_STATUS[c.status],
      ROTULO_PRIORIDADE[c.prioridade],
      c.categoria.nome,
      (c.localId && caminho.get(c.localId)) || c.localTexto,
      c.descricao,
      c.prazoEm && formatarDataHora(c.prazoEm),
      c.concluidoEm && formatarDataHora(c.concluidoEm),
      c.atribuicoes.map((a) => (a.usuarioId && nomes.get(a.usuarioId)) || (a.fornecedorId && nomes.get(a.fornecedorId)) || a.equipe).filter(Boolean).join(", "),
      c.avaliacao?.nota,
    ]),
  );
  await auditar({ usuarioId: u.id, acao: "exportar", entidade: "manutencao.chamado", dados: { formato: "csv", linhas: chamados.length, filtro: url.search } });
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="chamados-${chaveDia(new Date())}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
