import { Suspense } from "react";
import { Download, Plus } from "lucide-react";
import { db } from "@/core/db";
import { exigirPermissao } from "@/core/auth/sessao";
import { achatarArvore, arvoreDeLocais } from "@/core/locais/servico";
import { TituloPagina } from "@/ui/components/titulo";
import { BotaoLink } from "@/ui/components/botao";
import { P } from "@/modules/manutencao/permissoes";
import { listarChamados, responsaveisPossiveis } from "@/modules/manutencao/servicos/chamados";
import { lerFiltro } from "@/modules/manutencao/servicos/filtros";
import { paraLinhas } from "@/modules/manutencao/ui/dados-lista";
import { ListaChamados } from "@/modules/manutencao/ui/lista-chamados";
import { FiltrosSalvos } from "@/modules/manutencao/ui/filtros-salvos";
import { BarraFiltros } from "@/modules/manutencao/ui/barra-filtros";

export const metadata = { title: "Chamados" };

export default async function Chamados({ searchParams }: PageProps<"/painel/manutencao/chamados">) {
  const u = await exigirPermissao(P.chamadoVer);
  const sp = await searchParams;
  const filtro = lerFiltro(sp, u.id);
  const [chamados, categorias, locais, tecnicos] = await Promise.all([
    listarChamados(filtro),
    db.categoria.findMany({ where: { ativo: true }, orderBy: { ordem: "asc" }, select: { id: true, nome: true } }),
    arvoreDeLocais(),
    responsaveisPossiveis(),
  ]);
  const linhas = await paraLinhas(chamados);
  const qs = new URLSearchParams(Object.entries(sp).flatMap(([k, v]) => (Array.isArray(v) ? v.map((x) => [k, x]) : v ? [[k, v]] : []))).toString();
  return (
    <>
      <TituloPagina
        titulo="Chamados"
        descricao={`${linhas.length} chamado(s) nesta visão.`}
        acoes={
          <>
            {u.pode(P.relatorioVer) && (
              <BotaoLink href={`/api/manutencao/relatorios/chamados.csv?${qs}`} variante="secundario" prefetch={false}>
                <Download aria-hidden className="size-5" /> CSV
              </BotaoLink>
            )}
            <BotaoLink href="/avisar">
              <Plus aria-hidden className="size-5" /> Registrar chamado
            </BotaoLink>
          </>
        }
      />
      <Suspense>
        <FiltrosSalvos base="/painel/manutencao/chamados" />
      </Suspense>
      <BarraFiltros
        valores={sp}
        categorias={categorias}
        locais={achatarArvore(locais).map((l) => ({ id: l.id, rotulo: `${"  ".repeat(l.nivel)}${l.nome}` }))}
        responsaveis={tecnicos}
      />
      <ListaChamados linhas={linhas} podeMassa={u.pode(P.chamadoTriar)} tecnicos={tecnicos} />
    </>
  );
}
