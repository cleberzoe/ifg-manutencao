import { notFound } from "next/navigation";
import { db } from "@/core/db";
import { exigirPermissao } from "@/core/auth/sessao";
import { TituloPagina } from "@/ui/components/titulo";
import { formatarDataHora } from "@/core/util";
import { P } from "@/modules/manutencao/permissoes";
import { excluirEventoAcao } from "@/modules/manutencao/acoes-agenda";

export default async function Evento({ params }: PageProps<"/painel/manutencao/agenda/eventos/[id]">) {
  const u = await exigirPermissao(P.agendaVer);
  const { id } = await params;
  const e = await db.eventoAgenda.findUnique({ where: { id } });
  if (!e) notFound();
  const local = e.localId ? await db.local.findUnique({ where: { id: e.localId } }) : null;
  const empresa = e.fornecedorId ? await db.fornecedor.findUnique({ where: { id: e.fornecedorId } }) : null;
  return (
    <>
      <TituloPagina titulo={e.titulo} descricao={`${formatarDataHora(e.inicio)} até ${formatarDataHora(e.fim)}`} />
      <dl className="mb-6 grid max-w-xl grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        <dt className="text-texto-suave">Tipo</dt>
        <dd>{{ VISITA_TERCEIRO: "Visita de empresa terceirizada", INDISPONIBILIDADE: "Espaço indisponível", OUTRO: "Outro" }[e.tipo]}</dd>
        {local && (<><dt className="text-texto-suave">Local</dt><dd>{local.nome}</dd></>)}
        {empresa && (<><dt className="text-texto-suave">Empresa</dt><dd>{empresa.razaoSocial}</dd></>)}
        {e.descricao && (<><dt className="text-texto-suave">Detalhes</dt><dd>{e.descricao}</dd></>)}
      </dl>
      {u.pode(P.agendaGerenciar) && (
        <form action={excluirEventoAcao}>
          <input type="hidden" name="id" value={e.id} />
          <button type="submit" className="min-h-11 rounded-md border-2 border-perigo px-4 font-semibold text-perigo">Tirar da agenda</button>
        </form>
      )}
    </>
  );
}
