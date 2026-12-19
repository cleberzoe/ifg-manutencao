import Link from "next/link";
import { Package, Plus } from "lucide-react";
import { db } from "@/core/db";
import { exigirPermissao } from "@/core/auth/sessao";
import { BotaoLink } from "@/ui/components/botao";
import { TituloPagina } from "@/ui/components/titulo";
import { EstadoVazio } from "@/ui/components/vazio";
import { formatarData, cn } from "@/core/util";
import { P } from "@/modules/manutencao/permissoes";
import { ROTULO_SOLICITACAO } from "@/modules/manutencao/materiais";
import type { StatusSolicitacao } from "@/generated/prisma/enums";

export const metadata = { title: "Materiais" };

const ABAS: [string, string, StatusSolicitacao[] | null][] = [
  ["pendentes", "Para analisar", ["ENVIADA", "EM_ANALISE"]],
  ["aprovadas", "Aguardando compra", ["APROVADA"]],
  ["todas", "Todas", null],
];

export default async function Materiais({ searchParams }: PageProps<"/painel/manutencao/materiais">) {
  const u = await exigirPermissao(P.materialSolicitar);
  const sp = await searchParams;
  const aprovador = u.pode(P.materialAprovar);
  const aba = aprovador ? (ABAS.find((a) => a[0] === sp.aba) ?? ABAS[0]!) : null;
  const lista = await db.solicitacaoMaterial.findMany({
    where: aprovador ? { ...(aba?.[2] ? { status: { in: aba[2] } } : {}), OR: [{ status: { not: "RASCUNHO" } }, { solicitanteId: u.id }] } : { solicitanteId: u.id },
    include: { itens: { select: { descricao: true }, orderBy: { ordem: "asc" } } },
    orderBy: [{ urgencia: "desc" }, { updatedAt: "desc" }],
    take: 200,
  });
  const nomes = new Map((await db.usuario.findMany({ where: { id: { in: lista.map((s) => s.solicitanteId) } }, select: { id: true, nome: true } })).map((x) => [x.id, x.nome]));
  return (
    <>
      <TituloPagina
        titulo="Materiais"
        descricao={aprovador ? "Pedidos de compra de materiais feitos pelos servidores e pela equipe." : "Seus pedidos de compra de materiais."}
        acoes={<BotaoLink href="/painel/manutencao/materiais/nova"><Plus aria-hidden className="size-5" /> Solicitar material</BotaoLink>}
      />
      {aprovador && (
        <nav aria-label="Situação" className="mb-4 flex flex-wrap gap-2">
          {ABAS.map(([id, r]) => (
            <Link key={id} href={`?aba=${id}`} aria-current={aba?.[0] === id ? "page" : undefined} className={cn("inline-flex min-h-11 items-center rounded-full border-2 px-4 text-sm font-semibold no-underline", aba?.[0] === id ? "border-primaria bg-primaria text-primaria-texto" : "border-borda text-texto")}>
              {r}
            </Link>
          ))}
        </nav>
      )}
      {lista.length === 0 ? (
        <EstadoVazio icone={Package} titulo="Nenhuma solicitação aqui" acao={<BotaoLink href="/painel/manutencao/materiais/nova">Solicitar material</BotaoLink>}>
          Peça lâmpadas, peças, ferramentas ou qualquer material que a equipe precise comprar.
        </EstadoVazio>
      ) : (
        <ul className="divide-y divide-borda rounded-lg border border-borda bg-superficie">
          {lista.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <Link href={`/painel/manutencao/materiais/${s.id}`} className="font-semibold">{s.numero ?? "Rascunho"}</Link>
                {s.urgencia !== "NORMAL" && <span className={cn("ml-2 text-sm font-bold", s.urgencia === "URGENTE" ? "text-vermelho-700" : "text-alerta-600")}>{s.urgencia === "URGENTE" ? "⚠ Urgente" : "Alta"}</span>}
                <p className="truncate text-sm">{s.itens.map((i) => i.descricao).join(", ")}</p>
                <p className="text-xs text-texto-suave">{nomes.get(s.solicitanteId)} · {formatarData(s.updatedAt)}</p>
              </div>
              <span className="rounded-full border border-borda px-3 py-0.5 text-sm font-semibold">{ROTULO_SOLICITACAO[s.status]}</span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
