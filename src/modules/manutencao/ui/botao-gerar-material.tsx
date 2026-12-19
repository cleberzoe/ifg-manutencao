import Link from "next/link";
import { Package } from "lucide-react";

/** Atalho: gera uma solicitação de material ligada a este chamado. */
export function BotaoGerarMaterial({ chamadoId }: { chamadoId: string }) {
  return (
    <Link
      href={`/painel/manutencao/materiais/nova?chamado=${chamadoId}`}
      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md border-2 border-primaria px-4 font-semibold text-primaria no-underline hover:bg-primaria-sutil"
    >
      <Package aria-hidden className="size-5" /> Pedir material para este chamado
    </Link>
  );
}
