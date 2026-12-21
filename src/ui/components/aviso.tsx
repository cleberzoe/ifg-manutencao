import type { ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";
import { cn } from "@/core/util";

type Tipo = "info" | "sucesso" | "alerta" | "erro";

const estilo: Record<Tipo, { classe: string; Icone: typeof Info; rotulo: string }> = {
  info: { classe: "border-info bg-info-sutil text-info", Icone: Info, rotulo: "Informação" },
  sucesso: { classe: "border-sucesso-borda bg-sucesso-sutil text-sucesso", Icone: CheckCircle2, rotulo: "Tudo certo" },
  alerta: { classe: "border-alerta bg-alerta-sutil text-alerta", Icone: AlertTriangle, rotulo: "Atenção" },
  erro: { classe: "border-perigo bg-perigo-sutil text-perigo", Icone: XCircle, rotulo: "Erro" },
};

/** Mensagem em destaque. Sempre ícone + texto, nunca só cor. */
export function Aviso({ tipo = "info", titulo, children, className }: { tipo?: Tipo; titulo?: string; children?: ReactNode; className?: string }) {
  const { classe, Icone, rotulo } = estilo[tipo];
  return (
    <div role={tipo === "erro" ? "alert" : "status"} className={cn("flex gap-3 rounded-lg border-l-[3px] px-4 py-3", classe, className)}>
      <Icone aria-hidden className="mt-0.5 size-5 shrink-0" />
      <div className="text-sm leading-relaxed">
        <span className="sr-only">{rotulo}: </span>
        {titulo && <p className="font-semibold">{titulo}</p>}
        {children}
      </div>
    </div>
  );
}
