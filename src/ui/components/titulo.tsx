import type { ReactNode } from "react";

export function TituloPagina({ titulo, descricao, acoes }: { titulo: string; descricao?: ReactNode; acoes?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b-2 border-borda pb-4">
      <div>
        <h1 className="text-[1.75rem] leading-tight font-bold tracking-tight">{titulo}</h1>
        {descricao && <p className="mt-1 max-w-prose text-texto-suave">{descricao}</p>}
      </div>
      {acoes && <div className="flex flex-wrap gap-2">{acoes}</div>}
    </div>
  );
}
