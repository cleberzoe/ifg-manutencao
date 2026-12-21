import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/** Estado vazio: diz o que fazer a seguir. */
export function EstadoVazio({ icone: Icone, titulo, children, acao }: { icone: LucideIcon; titulo: string; children?: ReactNode; acao?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-xl border border-dashed border-borda-controle/50 bg-superficie p-8">
      <Icone aria-hidden className="size-8 text-texto-suave" />
      <h2 className="text-lg font-semibold tracking-tight">{titulo}</h2>
      {children && <div className="max-w-prose text-texto-suave">{children}</div>}
      {acao}
    </div>
  );
}
