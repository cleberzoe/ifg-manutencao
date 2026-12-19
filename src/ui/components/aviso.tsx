import type { ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";
import { cn } from "@/core/util";

type Tipo = "info" | "sucesso" | "alerta" | "erro";

const estilo: Record<Tipo, { classe: string; Icone: typeof Info; rotulo: string }> = {
  info: { classe: "border-info-700 bg-info-50 text-info-700", Icone: Info, rotulo: "Informação" },
  sucesso: { classe: "border-verde-700 bg-verde-50 text-verde-900", Icone: CheckCircle2, rotulo: "Tudo certo" },
  alerta: { classe: "border-alerta-600 bg-alerta-50 text-alerta-600", Icone: AlertTriangle, rotulo: "Atenção" },
  erro: { classe: "border-vermelho-700 bg-vermelho-50 text-vermelho-900", Icone: XCircle, rotulo: "Erro" },
};

/** Mensagem em destaque. Sempre ícone + texto, nunca só cor. */
export function Aviso({ tipo = "info", titulo, children, className }: { tipo?: Tipo; titulo?: string; children?: ReactNode; className?: string }) {
  const { classe, Icone, rotulo } = estilo[tipo];
  return (
    <div role={tipo === "erro" ? "alert" : "status"} className={cn("flex gap-3 rounded-md border-l-4 p-4", classe, className)}>
      <Icone aria-hidden className="mt-0.5 size-5 shrink-0" />
      <div className="text-sm leading-relaxed">
        <span className="sr-only">{rotulo}: </span>
        {titulo && <p className="font-bold">{titulo}</p>}
        {children}
      </div>
    </div>
  );
}
