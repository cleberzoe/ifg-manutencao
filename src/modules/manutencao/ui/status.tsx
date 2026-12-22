import { CalendarClock, CheckCircle2, CircleDot, Copy, Hammer, Hourglass, Search, XCircle, type LucideIcon } from "lucide-react";
import type { Prioridade, StatusChamado } from "@/generated/prisma/enums";
import { cn } from "@/core/util";
import { ROTULO_PRIORIDADE, ROTULO_STATUS, ROTULO_STATUS_PUBLICO, type SituacaoPrazo } from "../regras";

const VISUAL: Record<StatusChamado, { icone: LucideIcon; classe: string }> = {
  RECEBIDO: { icone: CircleDot, classe: "bg-info-sutil text-info border-info" },
  EM_TRIAGEM: { icone: Search, classe: "bg-info-sutil text-info border-info" },
  AGENDADO: { icone: CalendarClock, classe: "bg-sucesso-sutil text-sucesso border-sucesso-borda" },
  EM_EXECUCAO: { icone: Hammer, classe: "bg-sucesso-sutil text-sucesso border-sucesso-borda" },
  AGUARDANDO: { icone: Hourglass, classe: "bg-alerta-sutil text-alerta border-alerta" },
  CONCLUIDO: { icone: CheckCircle2, classe: "bg-verde-700 text-white border-sucesso-borda" },
  RECUSADO: { icone: XCircle, classe: "bg-neutro-sutil text-neutro border-neutro-borda" },
  DUPLICADO: { icone: Copy, classe: "bg-neutro-sutil text-neutro border-neutro-borda" },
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
  BAIXA: "text-texto-suave",
  MEDIA: "text-texto",
  ALTA: "text-alerta",
  URGENTE: "text-perigo",
};

export function SeloPrioridade({ prioridade }: { prioridade: Prioridade }) {
  const barras = { BAIXA: 1, MEDIA: 2, ALTA: 3, URGENTE: 4 }[prioridade];
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-sm font-semibold", PRIORIDADE[prioridade])}>
      <span aria-hidden className="flex items-end gap-0.5">
        {[1, 2, 3, 4].map((i) => (
          <span key={i} className={cn("w-1 rounded-sm", i <= barras ? "bg-current" : "bg-current opacity-25")} style={{ height: `${4 + i * 3}px` }} />
        ))}
      </span>
      {ROTULO_PRIORIDADE[prioridade]}
    </span>
  );
}

export function SeloPrazo({ situacao }: { situacao: SituacaoPrazo }) {
  if (situacao === "vencido")
    return <span className="inline-flex items-center gap-1 rounded bg-vermelho-700 px-2 py-0.5 text-xs font-semibold text-white">⚠ Vencido</span>;
  if (situacao === "vencendo")
    return <span className="inline-flex items-center gap-1 rounded border border-alerta bg-alerta-sutil px-2 py-0.5 text-xs font-semibold text-alerta">⏱ Vence em breve</span>;
  return null;
}
