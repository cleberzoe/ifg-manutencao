import Link from "next/link";
import { Download, FileText } from "lucide-react";
import { db } from "@/core/db";
import { exigirPermissao } from "@/core/auth/sessao";
import { achatarArvore, arvoreDeLocais } from "@/core/locais/servico";
import { TituloPagina } from "@/ui/components/titulo";
import { BotaoLink, classesBotao } from "@/ui/components/botao";
import { P } from "@/modules/manutencao/permissoes";
import { ROTULO_STATUS, STATUS_ABERTOS } from "@/modules/manutencao/regras";
import { formatarDuracao } from "@/modules/manutencao/indicadores";
import { dadosDoPainel, filtroParaQuery, lerFiltroRelatorio } from "@/modules/manutencao/servicos/relatorios";
import { responsaveisPossiveis } from "@/modules/manutencao/servicos/chamados";
import { chaveDia } from "@/modules/manutencao/datas";
import { formatarData } from "@/core/util";
import { Barras, Indicador } from "@/modules/manutencao/ui/graficos";

export const metadata = { title: "Painel de manutenções" };

const campo = "min-h-11 rounded-md border border-borda-controle bg-superficie px-3";

export default async function PainelManutencao({ searchParams }: PageProps<"/painel/manutencao">) {
  const u = await exigirPermissao(P.relatorioVer);
  const sp = await searchParams;
  const f = lerFiltroRelatorio(sp);
  const [{ indicadores: ind, fila }, categorias, locais, responsaveis, materiaisPendentes] = await Promise.all([
    dadosDoPainel(f),
    db.categoria.findMany({ orderBy: { ordem: "asc" }, select: { id: true, nome: true } }),
    arvoreDeLocais(),
    responsaveisPossiveis(),
    db.solicitacaoMaterial.count({ where: { status: { in: ["ENVIADA", "EM_ANALISE"] } } }),
  ]);
  const q = filtroParaQuery(f);
  const filaQs = new URLSearchParams(q);
  filaQs.delete("de");
  filaQs.delete("ate");
  const linkFila = (extra: string) => `/painel/manutencao/chamados?${[filaQs.toString(), extra].filter(Boolean).join("&")}`;

  return (
    <>
      <TituloPagina
        titulo="Painel de manutenções"
        descricao={`Chamados abertos de ${formatarData(f.de)} a ${formatarData(f.ate)}, e a fila como está agora.`}
        acoes={
          <>
            <BotaoLink href={`/api/manutencao/relatorios/chamados.csv?status=todos&${q}`} variante="secundario" prefetch={false}>
              <Download aria-hidden className="size-5" /> CSV dos chamados
            </BotaoLink>
            <BotaoLink href={`/api/manutencao/relatorios/relatorio.pdf?${q}`} variante="secundario" prefetch={false}>
              <FileText aria-hidden className="size-5" /> Relatório em PDF
            </BotaoLink>
          </>
        }
      />

      <form method="get" className="mb-6 flex flex-wrap items-end gap-3 rounded-lg border border-borda bg-superficie p-4" aria-label="Filtros do painel">
        <label className="flex flex-col gap-1 text-sm font-semibold">
          De
          <input type="date" name="de" defaultValue={chaveDia(f.de)} className={campo} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Até
          <input type="date" name="ate" defaultValue={chaveDia(f.ate)} className={campo} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Local
          <select name="local" defaultValue={f.localId ?? ""} className={campo}>
            <option value="">Todos</option>
            {achatarArvore(locais).map((l) => (
              <option key={l.id} value={l.id}>
                {"\u00a0\u00a0".repeat(l.nivel)}
                {l.nome}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Categoria
          <select name="categoria" defaultValue={f.categoriaId ?? ""} className={campo}>
            <option value="">Todas</option>
            {categorias.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Responsável
          <select name="responsavel" defaultValue={f.responsavelId ?? ""} className={campo}>
            <option value="">Todos</option>
            {responsaveis.map((r) => (
              <option key={r.id} value={r.id}>
                {r.nome}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className={classesBotao("primario")}>
          Aplicar
        </button>
        <Link href="/painel/manutencao" className="min-h-11 content-center">
          Limpar
        </Link>
      </form>

      <section aria-labelledby="agora" className="mb-8">
        <h2 id="agora" className="mb-3 text-lg font-semibold">
          Fila agora
        </h2>
        <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Indicador rotulo="Chamados abertos" valor={<Link href={linkFila("")}>{fila.total}</Link>} />
          <Indicador
            rotulo="Com prazo vencido"
            valor={<Link href={linkFila("prazo=vencidos")}>{fila.vencidos}</Link>}
            destaque={fila.vencidos ? "perigo" : undefined}
            detalhe={fila.vencidos ? "Precisam de atenção primeiro." : "Nenhum atrasado."}
          />
          <Indicador rotulo="Aguardando material ou terceiro" valor={fila.porStatus.AGUARDANDO} />
          <Indicador
            rotulo="Materiais para analisar"
            valor={<Link href="/painel/manutencao/materiais">{materiaisPendentes}</Link>}
            detalhe="Solicitações enviadas ou em análise."
          />
        </dl>
        <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm" aria-label="Abertos por situação">
          {STATUS_ABERTOS.map((s) => (
            <li key={s}>
              <Link href={linkFila(`status=${s}`)}>{ROTULO_STATUS[s]}</Link>: <strong className="tabular-nums">{fila.porStatus[s]}</strong>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="periodo" className="mb-8">
        <h2 id="periodo" className="mb-3 text-lg font-semibold">
          No período
        </h2>
        <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Indicador rotulo="Chamados recebidos" valor={ind.recebidos} detalhe={`${ind.concluidos} concluído(s)`} />
          <Indicador rotulo="Tempo até concluir" valor={formatarDuracao(ind.medianaHoras)} detalhe="Metade dos chamados concluídos levou até esse tempo." />
          <Indicador rotulo="Concluídos no prazo" valor={ind.noPrazoPct == null ? "–" : `${ind.noPrazoPct}%`} detalhe="Entre os concluídos que tinham prazo." />
          <Indicador
            rotulo="Satisfação"
            valor={ind.satisfacaoMedia == null ? "–" : `${ind.satisfacaoMedia.toLocaleString("pt-BR")} de 5`}
            detalhe={`${ind.avaliacoes} avaliação(ões) de quem avisou.`}
          />
        </dl>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <Barras titulo="Locais com mais chamados" itens={ind.porLocal} vazio="Nenhum chamado no período." />
        <Barras titulo="Chamados por categoria" itens={ind.porCategoria} vazio="Nenhum chamado no período." />
      </div>
      <p className="mt-4 text-sm text-texto-suave">
        Chamados recusados e duplicados não entram nas contagens por local e categoria.
        {u.pode(P.materialAprovar) && (
          <>
            {" "}
            Solicitações de material: <a href="/api/manutencao/relatorios/solicitacoes.csv">baixar CSV</a>.
          </>
        )}
      </p>
    </>
  );
}
