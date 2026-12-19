import {
  AirVent, Armchair, CircleHelp, Droplets, Monitor, PaintRoller, ShieldAlert, SprayCan, Trees, Zap, Wrench,
  type LucideIcon, type LucideProps,
} from "lucide-react";

/** Ícones que podem ser escolhidos por nome (categorias guardadas no banco). */
export const ICONES: Record<string, LucideIcon> = { AirVent, Armchair, CircleHelp, Droplets, Monitor, PaintRoller, ShieldAlert, SprayCan, Trees, Zap, Wrench };

export function IconeNome({ nome, ...props }: { nome: string } & LucideProps) {
  const I = ICONES[nome] ?? Wrench;
  return <I {...props} />;
}
