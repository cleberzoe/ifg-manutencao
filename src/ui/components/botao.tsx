import { forwardRef, type ButtonHTMLAttributes } from "react";
import Link, { type LinkProps } from "next/link";
import { cn } from "@/core/util";

type Variante = "primario" | "secundario" | "fantasma" | "perigo";
type Tamanho = "md" | "lg";

const base =
  "inline-flex items-center justify-center gap-2 rounded-md font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60 min-h-11 min-w-11";
const variantes: Record<Variante, string> = {
  primario: "bg-primaria text-primaria-texto hover:bg-primaria-hover",
  secundario: "border border-borda-controle/60 text-texto bg-superficie hover:bg-bg-sutil",
  fantasma: "text-texto hover:bg-bg-sutil",
  perigo: "bg-perigo text-white hover:opacity-90",
};
const tamanhos: Record<Tamanho, string> = {
  md: "px-4 py-2 text-[0.9375rem]",
  lg: "px-6 py-3 text-lg",
};

export function classesBotao(variante: Variante = "primario", tamanho: Tamanho = "md", extra?: string) {
  return cn(base, variantes[variante], tamanhos[tamanho], extra);
}

export interface BotaoProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: Variante;
  tamanho?: Tamanho;
}

export const Botao = forwardRef<HTMLButtonElement, BotaoProps>(function Botao(
  { variante, tamanho, className, type = "button", ...props },
  ref,
) {
  return <button ref={ref} type={type} className={classesBotao(variante, tamanho, className)} {...props} />;
});

export function BotaoLink({
  variante,
  tamanho,
  className,
  children,
  ...props
}: LinkProps & { variante?: Variante; tamanho?: Tamanho; className?: string; children: React.ReactNode }) {
  return (
    <Link className={cn(classesBotao(variante, tamanho, className), "no-underline")} {...props}>
      {children}
    </Link>
  );
}
