import Link from "next/link";
import { Plus, Repeat } from "lucide-react";
import { db } from "@/core/db";
import { exigirPermissao } from "@/core/auth/sessao";
import { BotaoLink } from "@/ui/components/botao";
import { TituloPagina } from "@/ui/components/titulo";
import { EstadoVazio } from "@/ui/components/vazio";
import { Aviso } from "@/ui/components/aviso";
import { formatarData } from "@/core/util";
import { P } from "@/modules/manutencao/permissoes";
import { descreverPeriodicidade } from "@/modules/manutencao/recorrencia";

export const metadata = { title: "Serviços preventivos" };

export default async function Servicos({ searchParams }: PageProps<"/painel/manutencao/servicos">) {
  await exigirPermissao(P.agendaGerenciar);
  const sp = await searchParams;
  const servicos = await db.servicoRecorrente.findMany({
    orderBy: { nome: "asc" },
    include: { ordens: { where: { status: { in: ["PREVISTA", "EM_EXECUCAO"] } }, orderBy: { previstaPara: "asc" }, take: 1 }, _count: { select: { checklist: true } } },
  });
  return (
    <>
      <TituloPagina
        titulo="Serviços preventivos"
        descricao="Serviços que se repetem. O sistema gera as ordens de serviço e coloca na agenda automaticamente."
        acoes={<BotaoLink href="/painel/manutencao/servicos/novo"><Plus aria-hidden className="size-5" /> Novo serviço</BotaoLink>}
      />
      {sp.salvo && <Aviso tipo="sucesso" className="mb-4">Serviço salvo. As ordens dos próximos 90 dias já estão na agenda.</Aviso>}
      {servicos.length === 0 ? (
        <EstadoVazio icone={Repeat} titulo="Nenhum serviço preventivo" acao={<BotaoLink href="/painel/manutencao/servicos/novo">Cadastrar o primeiro</BotaoLink>}>
          Exemplos: limpeza de caixa d&apos;água (semestral), troca de filtros de ar-condicionado (mensal), recarga de extintores (anual), dedetização, poda.
        </EstadoVazio>
      ) : (
        <ul className="flex flex-col gap-3">
          {servicos.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-borda bg-superficie p-4">
              <div>
                <Link href={`/painel/manutencao/servicos/${s.id}`} className="font-semibold">{s.nome}</Link>
                <p className="text-sm text-texto-suave">
                  {descreverPeriodicidade(s.periodicidade, s.intervalo)} · {s.localIds.length} local(is) · {s._count.checklist} item(ns) no checklist
                  {!s.ativo && " · pausado"}
                </p>
              </div>
              <p className="text-sm">
                {s.ordens[0] ? (
                  <>Próxima: <Link href={`/painel/manutencao/ordens/${s.ordens[0].id}`}>{formatarData(s.ordens[0].previstaPara)}</Link></>
                ) : (
                  <span className="text-texto-suave">Sem ordens previstas</span>
                )}
              </p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
