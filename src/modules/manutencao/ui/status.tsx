import { CalendarClock, CheckCircle2, CircleDot, Copy, Hammer, Hourglass, Search, XCircle, type LucideIcon } from "lucide-react";
import type { Prioridade, StatusChamado } from "@/generated/prisma/enums";
import { cn } from "@/core/util";
import { ROTULO_PRIORIDADE, ROTULO_STATUS, ROTULO_STATUS_PUBLICO, type SituacaoPrazo } from "../regras";

const VISUAL: Record<StatusChamado, { icone: LucideIcon; classe: string }> = {
  RECEBIDO: { icone: CircleDot, classe: "bg-info-50 text-info-700 border-info-700" },
  EM_TRIAGEM: { icone: Search, classe: "bg-info-50 text-info-700 border-info-700" },
  AGENDADO: { icone: CalendarClock, classe: "bg-verde-50 text-verde-800 border-verde-700" },
  EM_EXECUCAO: { icone: Hammer, classe: "bg-verde-50 text-verde-800 border-verde-700" },
  AGUARDANDO: { icone: Hourglass, classe: "bg-alerta-50 text-alerta-600 border-alerta-600" },
  CONCLUIDO: { icone: CheckCircle2, classe: "bg-verde-700 text-white border-verde-700" },
  RECUSADO: { icone: XCircle, classe: "bg-cinza-100 text-cinza-700 border-cinza-500" },
  DUPLICADO: { icone: Copy, classe: "bg-cinza-100 text-cinza-700 border-cinza-500" },
};

/** Status sempre com cor + ícone + texto. */
export function SeloStatus({ status, publico = false, className }: { status: StatusChamado; publico?: boolean; className?: string }) {
  const { icone: I, classe } = VISUAL[status];
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-sm font-semibold whitespace-nowrap", classe, className)}>
      <I aria-hidden className="size-4" />
      {publico ? ROTULO_STATUS_PUBLICO[status] : ROTULO_STATUS[status]}
    </span>
  );
}

export function IconeStatus({ status, className }: { status: StatusChamado; className?: string }) {
  const I = VISUAL[status].icone;
  return <I aria-hidden className={className} />;
}

const PRIORIDADE: Record<Prioridade, string> = {
  BAIXA: "text-cinza-600",
  MEDIA: "text-texto",
  ALTA: "text-alerta-600",
  URGENTE: "text-vermelho-700",
};

export function SeloPrioridade({ prioridade }: { prioridade: Prioridade }) {
  const barras = { BAIXA: 1, MEDIA: 2, ALTA: 3, URGENTE: 4 }[prioridade];
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-sm font-semibold", PRIORIDADE[prioridade])}>
      <span aria-hidden className="flex items-end gap-0.5">
        {[1, 2, 3, 4].map((i) => (
          <span key={i} className={cn("w-1 rounded-sm", i <= barras ? "bg-current" : "bg-cinza-200")} style={{ height: `${4 + i * 3}px` }} />
        ))}
      </span>
      {ROTULO_PRIORIDADE[prioridade]}
    </span>
  );
}

export function SeloPrazo({ situacao }: { situacao: SituacaoPrazo }) {
  if (situacao === "vencido")
    return <span className="inline-flex items-center gap-1 rounded bg-vermelho-700 px-2 py-0.5 text-xs font-bold text-white">⚠ Vencido</span>;
  if (situacao === "vencendo")
    return <span className="inline-flex items-center gap-1 rounded border border-alerta-600 bg-alerta-50 px-2 py-0.5 text-xs font-bold text-alerta-600">⏱ Vence em breve</span>;
  return null;
}
