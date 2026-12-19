import Link from "next/link";
import { db } from "@/core/db";
import { exigirPermissao } from "@/core/auth/sessao";
import { arvoreDeLocais, type NoLocal } from "@/core/locais/servico";
import { TituloPagina } from "@/ui/components/titulo";
import { cn } from "@/core/util";
import { P } from "@/modules/manutencao/permissoes";
import { STATUS_ABERTOS } from "@/modules/manutencao/regras";

export const metadata = { title: "Mapa por local" };

function folhas(n: NoLocal): NoLocal[] {
  return n.filhos.length ? n.filhos.flatMap(folhas) : [n];
}

export default async function Mapa() {
  await exigirPermissao(P.chamadoVer);
  const arvore = await arvoreDeLocais(true);
  const contagem = await db.chamado.groupBy({ by: ["localId"], where: { status: { in: STATUS_ABERTOS } }, _count: true });
  const urgentes = await db.chamado.groupBy({ by: ["localId"], where: { status: { in: STATUS_ABERTOS }, prioridade: { in: ["URGENTE", "ALTA"] } }, _count: true });
  const n = new Map(contagem.map((c) => [c.localId, c._count]));
  const u = new Map(urgentes.map((c) => [c.localId, c._count]));

  return (
    <>
      <TituloPagina titulo="Mapa por local" descricao="Chamados abertos em cada ambiente. Toque num ambiente para ver a lista." />
      <p className="mb-4 flex flex-wrap gap-4 text-sm">
        <span className="inline-flex items-center gap-2"><span aria-hidden className="size-4 rounded border border-borda bg-superficie" /> Nenhum</span>
        <span className="inline-flex items-center gap-2"><span aria-hidden className="size-4 rounded bg-verde-100" /> 1 a 2</span>
        <span className="inline-flex items-center gap-2"><span aria-hidden className="size-4 rounded bg-verde-300" /> 3 ou mais</span>
        <span className="inline-flex items-center gap-2"><span aria-hidden className="size-4 rounded border-2 border-vermelho-700" /> Tem alta prioridade ou urgente</span>
      </p>
      <div className="grid gap-6 lg:grid-cols-2">
        {arvore.map((bloco) => {
          const itens = folhas(bloco);
          const total = itens.reduce((s, l) => s + (n.get(l.id) ?? 0), 0);
          return (
            <section key={bloco.id} aria-labelledby={`b-${bloco.id}`} className="rounded-lg border border-borda bg-superficie p-4">
              <h2 id={`b-${bloco.id}`} className="mb-3 flex items-baseline justify-between font-bold">
                {bloco.nome}
                <Link href={`/painel/manutencao/chamados?local=${bloco.id}`} className="text-sm font-semibold">{total} aberto(s)</Link>
              </h2>
              <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {itens.map((l) => {
                  const q = n.get(l.id) ?? 0;
                  return (
                    <li key={l.id}>
                      <Link
                        href={`/painel/manutencao/chamados?local=${l.id}`}
                        className={cn(
                          "flex min-h-16 flex-col justify-between rounded-md border p-2 text-sm text-texto no-underline",
                          q === 0 ? "border-borda" : q < 3 ? "border-transparent bg-verde-100 text-verde-950" : "border-transparent bg-verde-300 text-verde-950",
                          (u.get(l.id) ?? 0) > 0 && "border-2 border-vermelho-700",
                        )}
                      >
                        <span className="leading-tight">{l.nome}</span>
                        <span className="font-bold tabular-nums">{q} <span className="sr-only">chamado(s) aberto(s){(u.get(l.id) ?? 0) > 0 ? ", com alta prioridade" : ""}</span></span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </>
  );
}
