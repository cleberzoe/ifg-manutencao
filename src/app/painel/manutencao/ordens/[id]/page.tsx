import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/core/db";
import { exigirPermissao } from "@/core/auth/sessao";
import { TituloPagina } from "@/ui/components/titulo";
import { formatarDataHora } from "@/core/util";
import { P } from "@/modules/manutencao/permissoes";
import { ChecklistOrdem, FormularioOrdem } from "@/modules/manutencao/ui/ordem";
import { paraInputLocal } from "@/modules/manutencao/servicos/opcoes-servico";

export default async function Ordem({ params }: PageProps<"/painel/manutencao/ordens/[id]">) {
  const u = await exigirPermissao(P.agendaVer);
  const { id } = await params;
  const o = await db.ordemServico.findUnique({ where: { id }, include: { servico: true, checklist: { orderBy: { ordem: "asc" } } } });
  if (!o) notFound();
  const [locais, pessoas] = await Promise.all([
    db.local.findMany({ where: { id: { in: o.localIds } }, select: { nome: true } }),
    db.usuario.findMany({ where: { id: { in: [o.usuarioId, ...o.checklist.map((c) => c.feitoPorId)].filter((x): x is string => !!x) } }, select: { id: true, nome: true } }),
  ]);
  const nome = new Map(pessoas.map((p) => [p.id, p.nome]));
  const rotulo = { PREVISTA: "Prevista", EM_EXECUCAO: "Em execução", CONCLUIDA: "Concluída", CANCELADA: "Cancelada" }[o.status];
  return (
    <>
      <TituloPagina titulo={`${o.servico.nome}`} descricao={`${o.numero} · ${rotulo} · previsto para ${formatarDataHora(o.previstaPara)}`} />
      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <section className="rounded-lg border border-borda bg-superficie p-4">
          <dl className="mb-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            <dt className="text-texto-suave">Locais</dt>
            <dd>{locais.map((l) => l.nome).join(", ") || "—"}</dd>
            <dt className="text-texto-suave">Responsável</dt>
            <dd>{o.usuarioId ? nome.get(o.usuarioId) : "A definir"}</dd>
            {o.observacao && (<><dt className="text-texto-suave">Observação</dt><dd>{o.observacao}</dd></>)}
            {o.servico.descricao && (<><dt className="text-texto-suave">Sobre o serviço</dt><dd>{o.servico.descricao}</dd></>)}
          </dl>
          <h2 className="mb-2 font-semibold">Checklist</h2>
          <ChecklistOrdem pode={u.pode(P.osExecutar) && o.status !== "CANCELADA"} itens={o.checklist.map((c) => ({ id: c.id, texto: c.texto, feito: c.feito, quem: c.feitoPorId ? (nome.get(c.feitoPorId) ?? null) : null }))} />
        </section>
        <aside className="flex flex-col gap-4">
          {u.pode(P.osExecutar) && (
            <section className="rounded-lg border border-borda bg-superficie p-4">
              <h2 className="mb-3 font-semibold">Atualizar</h2>
              <FormularioOrdem id={o.id} version={o.version} status={o.status} podeGerenciar={u.pode(P.agendaGerenciar)} previstaPara={paraInputLocal(o.previstaPara)} />
            </section>
          )}
          {u.pode(P.agendaGerenciar) && <Link href={`/painel/manutencao/servicos/${o.servicoId}`}>Ver o serviço recorrente</Link>}
        </aside>
      </div>
    </>
  );
}
