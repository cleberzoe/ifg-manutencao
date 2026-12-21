import type { ReactNode } from "react";

export function TituloPagina({ titulo, descricao, acoes }: { titulo: string; descricao?: ReactNode; acoes?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl leading-tight font-semibold tracking-[-0.02em] sm:text-[1.75rem]">{titulo}</h1>
        {descricao && <p className="mt-2 max-w-prose text-[0.9375rem] text-texto-suave">{descricao}</p>}
      </div>
      {acoes && <div className="flex flex-wrap gap-2">{acoes}</div>}
    </div>
  );
}
