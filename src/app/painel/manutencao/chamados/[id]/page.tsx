import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Megaphone, TriangleAlert } from "lucide-react";
import { db } from "@/core/db";
import { exigirPermissao } from "@/core/auth/sessao";
import { formatarDataHora } from "@/core/util";
import { IconeNome } from "@/ui/icones";
import { P } from "@/modules/manutencao/permissoes";
import { destinosPermitidos, ROTULO_STATUS, situacaoPrazo } from "@/modules/manutencao/regras";
import { responsaveisPossiveis } from "@/modules/manutencao/servicos/chamados";
import { SeloPrazo, SeloPrioridade, SeloStatus } from "@/modules/manutencao/ui/status";
import { PainelAcoes } from "@/modules/manutencao/ui/painel-acoes";
import { BotaoGerarMaterial } from "@/modules/manutencao/ui/botao-gerar-material";

const ROTULO_EVENTO: Record<string, string> = {
  CRIADO: "Aviso recebido",
  STATUS: "Status",
  COMENTARIO: "Comentário",
  ATRIBUICAO: "Atribuição",
  PRIORIDADE: "Prioridade",
  AGENDAMENTO: "Agendamento",
  REFORCO: "Confirmação",
  FOTO: "Foto",
  MATERIAL: "Materiais usados",
  HORAS: "Horas",
  AVALIACAO: "Avaliação",
  REABERTO: "Reaberto",
};

export default async function Chamado({ params }: PageProps<"/painel/manutencao/chamados/[id]">) {
  const u = await exigirPermissao(P.chamadoVer);
  const { id } = await params;
  const c = await db.chamado.findUnique({
    where: { id },
    include: {
      local: true,
      categoria: true,
      eventos: { orderBy: { createdAt: "desc" } },
      atribuicoes: { where: { ativa: true } },
      avaliacao: true,
      duplicadoDe: { select: { id: true, protocolo: true } },
      duplicados: { select: { id: true, protocolo: true } },
    },
  });
  if (!c) notFound();
  const [tecnicos, fornecedores, anexos] = await Promise.all([
    responsaveisPossiveis(),
    db.fornecedor.findMany({ where: { ativo: true }, select: { id: true, razaoSocial: true }, orderBy: { razaoSocial: "asc" } }),
    db.anexo.findMany({ where: { entidade: "manutencao.chamado", entidadeId: id }, orderBy: { createdAt: "asc" } }),
  ]);
  const autores = new Map(
    (await db.usuario.findMany({ where: { id: { in: c.eventos.map((e) => e.usuarioId).filter((x): x is string => !!x) } }, select: { id: true, nome: true } })).map((x) => [x.id, x.nome]),
  );
  const horas = c.eventos.reduce((s, e) => s + Number(e.horas ?? 0), 0);
  const situacao = situacaoPrazo(c);
  const caminho = c.local ? await caminhoLocal(c.local.id) : null;
  const atr = c.atribuicoes[0] ?? null;

  return (
    <>
      <Link href="/painel/manutencao/chamados" className="mb-4 inline-flex min-h-11 items-center gap-1 text-sm font-semibold">
        <ArrowLeft aria-hidden className="size-4" /> Chamados
      </Link>
      <header className="mb-6 flex flex-col gap-3 border-b-2 border-borda pb-4">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-[1.75rem] leading-tight font-semibold tracking-tight tabular-nums">{c.protocolo}</h1>
          <SeloStatus status={c.status} />
          <SeloPrioridade prioridade={c.prioridade} />
          <SeloPrazo situacao={situacao} />
          {c.urgente && (
            <span className="inline-flex items-center gap-1 text-sm font-semibold text-perigo">
              <TriangleAlert aria-hidden className="size-4" /> Marcado como risco por quem avisou
            </span>
          )}
        </div>
        <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-texto-suave">
          <span className="inline-flex items-center gap-1 font-semibold text-texto">
            <IconeNome nome={c.categoria.icone} aria-hidden className="size-5" /> {c.categoria.nome}
          </span>
          <span>{caminho ?? c.localTexto ?? "Local não informado"}</span>
          {c.reforcos > 0 && (
            <span className="inline-flex items-center gap-1">
              <Megaphone aria-hidden className="size-4" /> +{c.reforcos} confirmações
            </span>
          )}
        </p>
      </header>

      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <div className="flex min-w-0 flex-col gap-6">
          <section className="rounded-lg border border-borda bg-superficie p-4">
            <h2 className="sr-only">Detalhes</h2>
            {c.descricao ? <p className="text-lg whitespace-pre-line">{c.descricao}</p> : <p className="text-texto-suave">Sem descrição (veja as fotos).</p>}
            {anexos.length > 0 && (
              <ul className="mt-4 flex flex-wrap gap-3">
                {anexos.map((a) => (
                  <li key={a.id}>
                    <a href={`/api/arquivos/${a.id}`} target="_blank" rel="noreferrer" className="block">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`/api/arquivos/${a.id}`} alt={`Foto ${a.rotulo === "aviso" ? "enviada no aviso" : a.rotulo === "antes" ? "antes do serviço" : "depois do serviço"}`} className="size-32 rounded-md border border-borda object-cover" />
                      <span className="mt-1 block text-center text-xs text-texto-suave">{a.rotulo === "aviso" ? "Do aviso" : a.rotulo === "antes" ? "Antes" : "Depois"}</span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
            <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
              <dt className="text-texto-suave">Aberto em</dt>
              <dd>{formatarDataHora(c.createdAt)} ({c.origem === "QRCODE" ? "QR code" : c.origem === "EQUIPE" ? "equipe" : c.origem === "PREVENTIVA" ? "preventiva" : "link"})</dd>
              {c.prazoEm && (
                <>
                  <dt className="text-texto-suave">Prazo</dt>
                  <dd>{formatarDataHora(c.prazoEm)}</dd>
                </>
              )}
              {c.agendadoPara && (
                <>
                  <dt className="text-texto-suave">Agendado para</dt>
                  <dd>{formatarDataHora(c.agendadoPara)}</dd>
                </>
              )}
              <dt className="text-texto-suave">Quem avisou</dt>
              <dd>
                {c.solicitanteNome || c.solicitanteContato ? `${c.solicitanteNome ?? "Sem nome"}${c.solicitanteContato ? ` · ${c.solicitanteContato}` : ""}` : "Anônimo"}
              </dd>
              {horas > 0 && (
                <>
                  <dt className="text-texto-suave">Horas</dt>
                  <dd>{horas.toLocaleString("pt-BR")} h</dd>
                </>
              )}
              {c.avaliacao && (
                <>
                  <dt className="text-texto-suave">Avaliação</dt>
                  <dd>
                    {"★".repeat(c.avaliacao.nota)}
                    {"☆".repeat(5 - c.avaliacao.nota)} <span className="sr-only">{c.avaliacao.nota} de 5</span>
                    {c.avaliacao.comentario && ` – “${c.avaliacao.comentario}”`}
                  </dd>
                </>
              )}
              {c.duplicadoDe && (
                <>
                  <dt className="text-texto-suave">Duplicado de</dt>
                  <dd><Link href={`/painel/manutencao/chamados/${c.duplicadoDe.id}`}>{c.duplicadoDe.protocolo}</Link></dd>
                </>
              )}
              {c.duplicados.length > 0 && (
                <>
                  <dt className="text-texto-suave">Duplicados</dt>
                  <dd>{c.duplicados.map((d) => <Link key={d.id} href={`/painel/manutencao/chamados/${d.id}`} className="mr-2">{d.protocolo}</Link>)}</dd>
                </>
              )}
            </dl>
          </section>

          <section aria-labelledby="linha-tempo">
            <h2 id="linha-tempo" className="mb-3 text-lg font-semibold">Linha do tempo</h2>
            <ol className="flex flex-col gap-3">
              {c.eventos.map((e) => (
                <li key={e.id} className="rounded-lg border border-borda bg-superficie p-3">
                  <p className="flex flex-wrap items-center gap-2 text-sm text-texto-suave">
                    <span className="font-semibold text-texto">{ROTULO_EVENTO[e.tipo]}</span>
                    <span>{formatarDataHora(e.createdAt)}</span>
                    <span>· {e.usuarioId ? (autores.get(e.usuarioId) ?? "Equipe") : "Público"}</span>
                    <span className={`rounded px-1.5 text-xs font-semibold ${e.publico ? "bg-info-sutil text-info" : "bg-neutro-sutil text-neutro"}`}>{e.publico ? "Público" : "Interno"}</span>
                  </p>
                  {e.tipo === "STATUS" && e.statusPara && (
                    <p className="mt-1">
                      {e.statusDe ? `${ROTULO_STATUS[e.statusDe]} → ` : ""}
                      <strong>{ROTULO_STATUS[e.statusPara]}</strong>
                    </p>
                  )}
                  {e.texto && <p className="mt-1 whitespace-pre-line">{e.texto}</p>}
                </li>
              ))}
            </ol>
          </section>
        </div>

        <aside className="flex flex-col gap-4">
          <PainelAcoes
            id={c.id}
            version={c.version}
            status={c.status}
            prioridade={c.prioridade}
            destinos={destinosPermitidos(c.status, u.pode)}
            podeTriar={u.pode(P.chamadoTriar)}
            podeAtualizar={u.pode(P.chamadoAtualizar)}
            usuarioId={u.id}
            tecnicos={tecnicos}
            fornecedores={fornecedores.map((f) => ({ id: f.id, nome: f.razaoSocial }))}
            atribuicaoAtual={atr && { tipo: atr.tipo, usuarioId: atr.usuarioId, equipe: atr.equipe, fornecedorId: atr.fornecedorId, contratoRef: atr.contratoRef }}
          />
          {u.pode(P.materialSolicitar) && <BotaoGerarMaterial chamadoId={c.id} />}
        </aside>
      </div>
    </>
  );
}

async function caminhoLocal(id: string): Promise<string> {
  const partes: string[] = [];
  let atual: string | null = id;
  while (atual) {
    const l: { nome: string; paiId: string | null } | null = await db.local.findUnique({ where: { id: atual }, select: { nome: true, paiId: true } });
    if (!l) break;
    partes.unshift(l.nome);
    atual = l.paiId;
  }
  return partes.join(" › ");
}
