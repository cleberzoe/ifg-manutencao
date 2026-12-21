import Link from "next/link";
import { forbidden, notFound } from "next/navigation";
import { db } from "@/core/db";
import { exigirPermissao } from "@/core/auth/sessao";
import { Aviso } from "@/ui/components/aviso";
import { BotaoLink } from "@/ui/components/botao";
import { TituloPagina } from "@/ui/components/titulo";
import { formatarDataHora } from "@/core/util";
import { P } from "@/modules/manutencao/permissoes";
import { podeEditarItens, proximosStatus, ROTULO_SOLICITACAO } from "@/modules/manutencao/materiais";
import { AcoesMaterial } from "@/modules/manutencao/ui/acoes-material";

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const num = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 3 });

export default async function Solicitacao({ params, searchParams }: PageProps<"/painel/manutencao/materiais/[id]">) {
  const u = await exigirPermissao(P.materialSolicitar);
  const { id } = await params;
  const sp = await searchParams;
  const s = await db.solicitacaoMaterial.findUnique({ where: { id }, include: { itens: { orderBy: { ordem: "asc" } }, eventos: { orderBy: { createdAt: "asc" } } } });
  if (!s) notFound();
  const dono = s.solicitanteId === u.id;
  if (!dono && !u.pode(P.materialAprovar)) forbidden();
  const [pessoas, local, chamado] = await Promise.all([
    db.usuario.findMany({ where: { id: { in: [s.solicitanteId, ...s.eventos.map((e) => e.usuarioId)].filter((x): x is string => !!x) } }, select: { id: true, nome: true } }),
    s.localId ? db.local.findUnique({ where: { id: s.localId } }) : null,
    s.chamadoId ? db.chamado.findUnique({ where: { id: s.chamadoId }, select: { id: true, protocolo: true } }) : null,
  ]);
  const nome = new Map(pessoas.map((p) => [p.id, p.nome]));
  const total = s.itens.reduce((t, i) => t + (i.valorEstimado ? Number(i.valorEstimado) * Number(i.quantidade) : 0), 0);
  return (
    <>
      <TituloPagina
        titulo={s.numero ? `Solicitação ${s.numero}` : "Rascunho de solicitação"}
        descricao={`${ROTULO_SOLICITACAO[s.status]} · pedida por ${nome.get(s.solicitanteId)}`}
        acoes={podeEditarItens(s.status, dono) ? <BotaoLink href={`/painel/manutencao/materiais/${s.id}/editar`} variante="secundario">Editar</BotaoLink> : null}
      />
      {sp.enviada && <Aviso tipo="sucesso" className="mb-4">Solicitação enviada para a Gerência de Administração.</Aviso>}
      {sp.salva && <Aviso tipo="info" className="mb-4">Rascunho salvo. Ele só chega à GEAD quando você enviar.</Aviso>}
      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <div className="flex flex-col gap-6">
          <section className="overflow-x-auto rounded-lg border border-borda bg-superficie">
            <table className="w-full text-left">
              <caption className="px-4 pt-3 text-left font-semibold">Itens</caption>
              <thead className="border-b border-borda text-sm">
                <tr><th scope="col" className="px-4 py-2">Descrição</th><th scope="col" className="px-4 py-2 text-right">Qtd.</th><th scope="col" className="px-4 py-2">Un.</th><th scope="col" className="px-4 py-2 text-right">Valor est.</th><th scope="col" className="px-4 py-2">CATMAT</th></tr>
              </thead>
              <tbody>
                {s.itens.map((i) => (
                  <tr key={i.id} className="border-b border-borda last:border-0">
                    <td className="px-4 py-2">{i.descricao}</td>
                    <td className="px-4 py-2 text-right tabular-nums">{num.format(Number(i.quantidade))}</td>
                    <td className="px-4 py-2">{i.unidade}</td>
                    <td className="px-4 py-2 text-right tabular-nums">{i.valorEstimado ? brl.format(Number(i.valorEstimado)) : "–"}</td>
                    <td className="px-4 py-2 text-sm">{i.codigoCatmat ?? "–"}</td>
                  </tr>
                ))}
              </tbody>
              {total > 0 && <tfoot><tr><td colSpan={3} className="px-4 py-2 text-right font-semibold">Total estimado</td><td className="px-4 py-2 text-right font-semibold tabular-nums">{brl.format(total)}</td><td /></tr></tfoot>}
            </table>
          </section>
          <section className="rounded-lg border border-borda bg-superficie p-4">
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
              <dt className="text-texto-suave">Para que serve</dt><dd className="whitespace-pre-line">{s.justificativa}</dd>
              <dt className="text-texto-suave">Urgência</dt><dd>{{ NORMAL: "Normal", ALTA: "Alta", URGENTE: "Urgente" }[s.urgencia]}</dd>
              {local && (<><dt className="text-texto-suave">Local</dt><dd>{local.nome}</dd></>)}
              {chamado && (<><dt className="text-texto-suave">Chamado</dt><dd><Link href={`/painel/manutencao/chamados/${chamado.id}`}>{chamado.protocolo}</Link></dd></>)}
              {s.links.length > 0 && (<><dt className="text-texto-suave">Referências</dt><dd className="flex flex-col">{s.links.map((l) => <a key={l} href={l} target="_blank" rel="noreferrer noopener" className="break-all">{l}</a>)}</dd></>)}
            </dl>
          </section>
          <section>
            <h2 className="mb-3 text-lg font-semibold">Histórico</h2>
            <ol className="flex flex-col gap-2">
              {s.eventos.map((e) => (
                <li key={e.id} className="rounded-lg border border-borda bg-superficie p-3">
                  <p className="text-sm text-texto-suave">{formatarDataHora(e.createdAt)} · {e.usuarioId ? nome.get(e.usuarioId) : "Sistema"}</p>
                  {e.statusPara && <p className="font-semibold">{ROTULO_SOLICITACAO[e.statusPara]}</p>}
                  {e.texto && <p className="whitespace-pre-line">{e.texto}</p>}
                </li>
              ))}
              {s.eventos.length === 0 && <li className="text-texto-suave">Ainda sem movimentação.</li>}
            </ol>
          </section>
        </div>
        <aside><AcoesMaterial id={s.id} version={s.version} proximos={proximosStatus(s.status, { dono, pode: u.pode })} /></aside>
      </div>
    </>
  );
}
