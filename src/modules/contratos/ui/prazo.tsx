import { AlertTriangle, CalendarCheck, CalendarClock, CalendarX, type LucideIcon } from "lucide-react";
import { cn } from "@/core/util";
import { descreverPrazo, diasEntre, formatarDia, hoje } from "../datas";
import { urgencia, type Urgencia } from "../regras";

const VISUAL: Record<Urgencia, { icone: LucideIcon; classe: string }> = {
  passou: { icone: CalendarX, classe: "bg-perigo-sutil text-perigo border-perigo" },
  critico: { icone: AlertTriangle, classe: "bg-perigo-sutil text-perigo border-perigo" },
  atencao: { icone: CalendarClock, classe: "bg-alerta-sutil text-alerta border-alerta" },
  proximo: { icone: CalendarClock, classe: "bg-info-sutil text-info border-info" },
  tranquilo: { icone: CalendarCheck, classe: "bg-neutro-sutil text-neutro border-neutro-borda" },
};

/** Data + quanto falta, com cor, ícone e texto (nunca só cor). */
export function SeloPrazo({ data, verbo, className }: { data: Date; verbo?: { futuro: string; hoje: string; passado: string }; className?: string }) {
  const dias = diasEntre(hoje(), data);
  const { icone: I, classe } = VISUAL[urgencia(dias)];
  return (
    <span className={cn("inline-flex flex-wrap items-center gap-x-2 gap-y-1", className)}>
      <span className="tabular-nums">{formatarDia(data)}</span>
      <span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-px text-xs font-medium whitespace-nowrap", classe)}>
        <I aria-hidden className="size-3.5" />
        {descreverPrazo(dias, verbo)}
      </span>
    </span>
  );
}

export const VERBO_VIGENCIA = { futuro: "termina em", hoje: "termina hoje", passado: "terminou há" };
