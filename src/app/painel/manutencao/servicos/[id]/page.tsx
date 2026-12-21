import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/core/db";
import { exigirPermissao } from "@/core/auth/sessao";
import { TituloPagina } from "@/ui/components/titulo";
import { formatarDataHora } from "@/core/util";
import { P } from "@/modules/manutencao/permissoes";
import { FormularioServico } from "@/modules/manutencao/ui/formulario-servico";
import { opcoesServico, paraInputLocal } from "@/modules/manutencao/servicos/opcoes-servico";

export default async function EditarServico({ params }: PageProps<"/painel/manutencao/servicos/[id]">) {
  await exigirPermissao(P.agendaGerenciar);
  const { id } = await params;
  const s = await db.servicoRecorrente.findUnique({
    where: { id },
    include: { checklist: { orderBy: { ordem: "asc" } }, ordens: { orderBy: { previstaPara: "asc" }, where: { previstaPara: { gte: new Date(Date.now() - 30 * 86_400_000) } }, take: 12 } },
  });
  if (!s) notFound();
  const op = await opcoesServico();
  return (
    <>
      <TituloPagina titulo={s.nome} />
      <div className="grid gap-8 xl:grid-cols-[1fr_320px]">
        <FormularioServico
          {...op}
          inicial={{
            id: s.id,
            nome: s.nome,
            descricao: s.descricao ?? "",
            periodicidade: s.periodicidade,
            intervalo: s.intervalo,
            inicio: paraInputLocal(s.inicioEm),
            duracaoMin: s.duracaoMin,
            usuarioId: s.usuarioId ?? "",
            fornecedorId: s.fornecedorId ?? "",
            contratoRef: s.contratoRef ?? "",
            checklist: s.checklist.map((c) => c.texto).join("\n"),
            ativo: s.ativo,
            localIds: s.localIds,
          }}
        />
        <aside>
          <h2 className="mb-2 font-semibold">Ordens de serviço</h2>
          <ul className="divide-y divide-borda rounded-lg border border-borda bg-superficie">
            {s.ordens.map((o) => (
              <li key={o.id} className="px-3 py-2 text-sm">
                <Link href={`/painel/manutencao/ordens/${o.id}`} className="font-semibold">{o.numero}</Link>
                <span className="block text-texto-suave">{formatarDataHora(o.previstaPara)} · {{ PREVISTA: "Prevista", EM_EXECUCAO: "Em execução", CONCLUIDA: "Concluída", CANCELADA: "Cancelada" }[o.status]}</span>
              </li>
            ))}
            {s.ordens.length === 0 && <li className="px-3 py-2 text-sm text-texto-suave">Nenhuma ordem gerada.</li>}
          </ul>
        </aside>
      </div>
    </>
  );
}
