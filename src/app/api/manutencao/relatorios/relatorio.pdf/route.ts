import { db } from "@/core/db";
import { usuarioAtual } from "@/core/auth/sessao";
import { auditar } from "@/core/auditoria";
import { formatarData, formatarDataHora } from "@/core/util";
import { achatarArvore, arvoreDeLocais } from "@/core/locais/servico";
import { gerarRelatorioPdf } from "@/core/pdf/relatorio";
import { P } from "@/modules/manutencao/permissoes";
import { ROTULO_STATUS, STATUS_ABERTOS } from "@/modules/manutencao/regras";
import { formatarDuracao } from "@/modules/manutencao/indicadores";
import { whereChamados } from "@/modules/manutencao/servicos/chamados";
import { dadosDoPainel, lerFiltroRelatorio } from "@/modules/manutencao/servicos/relatorios";
import { chaveDia } from "@/modules/manutencao/datas";

/** Relatório do período em PDF, com os mesmos filtros do painel. */
export async function GET(req: Request) {
  const u = await usuarioAtual();
  if (!u?.pode(P.relatorioVer)) return new Response("Sem acesso", { status: 403 });
  const f = lerFiltroRelatorio(Object.fromEntries(new URL(req.url).searchParams));
  const [{ indicadores: ind, fila }, locais, categoria, responsavel, chamados] = await Promise.all([
    dadosDoPainel(f),
    arvoreDeLocais(),
    f.categoriaId ? db.categoria.findUnique({ where: { id: f.categoriaId }, select: { nome: true } }) : null,
    f.responsavelId ? db.usuario.findUnique({ where: { id: f.responsavelId }, select: { nome: true } }) : null,
    db.chamado.findMany({
      where: await whereChamados({ localId: f.localId, categoriaId: f.categoriaId, responsavelId: f.responsavelId, de: f.de, ate: f.ate }),
      orderBy: { createdAt: "asc" },
      take: 2_000,
      select: { protocolo: true, createdAt: true, status: true, localId: true, localTexto: true, categoria: { select: { nome: true } }, concluidoEm: true },
    }),
  ]);
  const plano = achatarArvore(locais);
  const caminho = new Map(plano.map((l) => [l.id, l.caminho]));
  const filtros = [
    f.localId && `Local: ${caminho.get(f.localId) ?? "?"}`,
    categoria && `Categoria: ${categoria.nome}`,
    responsavel && `Responsável: ${responsavel.nome}`,
  ].filter(Boolean) as string[];

  const pdf = await gerarRelatorioPdf({
    titulo: "Relatório de manutenções",
    subtitulo: [`Chamados abertos de ${formatarData(f.de)} a ${formatarData(f.ate)}.`, filtros.length ? `Filtros: ${filtros.join("; ")}.` : "Todos os locais, categorias e responsáveis."],
    secoes: [
      {
        tipo: "numeros",
        titulo: "No período",
        itens: [
          { rotulo: "Chamados recebidos", valor: String(ind.recebidos) },
          { rotulo: "Concluídos", valor: String(ind.concluidos) },
          { rotulo: "Tempo até concluir (mediana)", valor: formatarDuracao(ind.medianaHoras) },
          { rotulo: "Concluídos no prazo", valor: ind.noPrazoPct == null ? "–" : `${ind.noPrazoPct}%` },
          { rotulo: `Satisfação (${ind.avaliacoes} avaliações)`, valor: ind.satisfacaoMedia == null ? "–" : `${ind.satisfacaoMedia.toLocaleString("pt-BR")} de 5` },
          { rotulo: "Abertos agora", valor: String(fila.total) },
          { rotulo: "Com prazo vencido agora", valor: String(fila.vencidos) },
          { rotulo: ROTULO_STATUS.AGUARDANDO, valor: String(fila.porStatus.AGUARDANDO) },
        ],
      },
      {
        tipo: "tabela",
        titulo: "Fila agora, por situação",
        colunas: [{ titulo: "Situação", largura: 4 }, { titulo: "Chamados", largura: 1, direita: true }],
        linhas: STATUS_ABERTOS.map((s) => [ROTULO_STATUS[s], String(fila.porStatus[s])]),
      },
      {
        tipo: "tabela",
        titulo: "Locais com mais chamados",
        colunas: [{ titulo: "Local", largura: 4 }, { titulo: "Chamados", largura: 1, direita: true }],
        linhas: ind.porLocal.map((l) => [l.nome, String(l.total)]),
        vazio: "Nenhum chamado no período.",
      },
      {
        tipo: "tabela",
        titulo: "Chamados por categoria",
        colunas: [{ titulo: "Categoria", largura: 4 }, { titulo: "Chamados", largura: 1, direita: true }],
        linhas: ind.porCategoria.map((l) => [l.nome, String(l.total)]),
        vazio: "Nenhum chamado no período.",
      },
      {
        tipo: "tabela",
        titulo: `Lista de chamados (${chamados.length})`,
        colunas: [
          { titulo: "Protocolo", largura: 2.2 },
          { titulo: "Recebido", largura: 1.4 },
          { titulo: "Local", largura: 3.2 },
          { titulo: "Categoria", largura: 2 },
          { titulo: "Situação", largura: 2 },
          { titulo: "Concluído", largura: 1.4 },
        ],
        linhas: chamados.map((c) => [
          c.protocolo,
          formatarData(c.createdAt),
          (c.localId && caminho.get(c.localId)) || c.localTexto || "–",
          c.categoria.nome,
          ROTULO_STATUS[c.status],
          c.concluidoEm ? formatarData(c.concluidoEm) : "–",
        ]),
        vazio: "Nenhum chamado no período.",
      },
    ],
    rodape: `Gerado em ${formatarDataHora(new Date())} por ${u.nome}`,
  });
  await auditar({ usuarioId: u.id, acao: "exportar", entidade: "manutencao.chamado", dados: { formato: "pdf", linhas: chamados.length } });
  return new Response(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="relatorio-manutencoes-${chaveDia(f.de)}-a-${chaveDia(f.ate)}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
