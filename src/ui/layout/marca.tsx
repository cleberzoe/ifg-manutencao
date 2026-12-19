import { cn } from "@/core/util";

/**
 * Marca do IFG Câmpus Senador Canedo.
 * Os arquivos oficiais (versões horizontal e vertical) ficam em public/marca/ —
 * veja public/marca/LEIAME.md. Regras do manual: área de proteção de 1 módulo,
 * nunca menor que 30 px, sem distorcer, recolorir ou aplicar sombra.
 * No tema escuro a marca fica sobre uma placa branca (versão positiva sobre fundo claro).
 */
export function Marca({ variante = "horizontal", className }: { variante?: "horizontal" | "vertical"; className?: string }) {
  const src = variante === "horizontal" ? "/marca/ifg-senador-canedo-horizontal.svg" : "/marca/ifg-senador-canedo-vertical.svg";
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt="Instituto Federal de Goiás – Câmpus Senador Canedo"
      className={cn("block h-auto min-h-[30px] rounded bg-white p-1", className)}
    />
  );
}
