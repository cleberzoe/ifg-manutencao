"use client";

import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";

/** O conteúdo aparece com um esmaecer curto ao mudar de tela. Não anima na primeira carga. */
export function TransicaoPagina({ children }: { children: ReactNode }) {
  const caminho = usePathname();
  const [primeiro] = useState(caminho);
  return (
    <div key={caminho} className={caminho === primeiro ? undefined : "entrada"}>
      {children}
    </div>
  );
}
