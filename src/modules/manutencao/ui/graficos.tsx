import type { ReactNode } from "react";
import { cn } from "@/core/util";

/** Número em destaque com rótulo. */
export function Indicador({ rotulo, valor, detalhe, destaque }: { rotulo: string; valor: ReactNode; detalhe?: ReactNode; destaque?: "perigo" }) {
  return (
    <div className={cn("cartao flex h-full flex-col gap-1 rounded-lg p-4", destaque === "perigo" && "border-perigo/45 bg-perigo-sutil/70")}>
      <dt className="text-sm text-texto-suave">{rotulo}</dt>
      <dd className={cn("text-[2rem] leading-tight font-semibold tabular-nums", destaque === "perigo" && "text-perigo [&_a]:text-perigo")}>{valor}</dd>
      {detalhe && <dd className="text-sm text-texto-suave">{detalhe}</dd>}
    </div>
  );
}

/**
 * Barras horizontais de uma série só. Cada linha já traz o número escrito,
 * então a lista funciona sem a barra (leitor de tela, impressão, alto contraste).
 */
export function Barras({ titulo, itens, unidade = "chamado(s)", vazio }: { titulo: string; itens: { nome: string; total: number; href?: string }[]; unidade?: string; vazio: string }) {
  const max = Math.max(1, ...itens.map((i) => i.total));
  return (
    <section aria-labelledby={`g-${titulo}`} className="rounded-lg cartao p-4">
      <h2 id={`g-${titulo}`} className="mb-3 text-lg font-semibold">
        {titulo}
      </h2>
      {itens.length === 0 ? (
        <p className="text-texto-suave">{vazio}</p>
      ) : (
        <ol className="flex flex-col gap-2">
          {itens.map((i) => (
            <li key={i.nome} className="grid grid-cols-[minmax(0,11rem)_1fr_auto] items-center gap-3" title={`${i.nome}: ${i.total} ${unidade}`}>
              <span className="truncate text-sm">{i.href ? <a href={i.href}>{i.nome}</a> : i.nome}</span>
              <span aria-hidden className="h-3 rounded-r bg-bg-sutil">
                <span className="block h-3 rounded-r bg-primaria forced-colors:bg-[CanvasText]" style={{ width: `${(i.total / max) * 100}%` }} />
              </span>
              <span className="text-sm font-semibold tabular-nums">
                {i.total}
                <span className="sr-only"> {unidade}</span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
