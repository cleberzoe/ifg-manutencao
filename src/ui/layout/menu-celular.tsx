"use client";

import { Menu } from "lucide-react";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** Menu do celular. A chave pelo endereço faz o menu fechar sozinho ao mudar de tela. */
export function MenuCelular({ children }: { children: ReactNode }) {
  return (
    <details key={usePathname()} className="lg:hidden">
      <summary className="barra-botao cursor-pointer list-none">
        <Menu aria-hidden className="size-6" />
        <span className="sr-only">Abrir menu</span>
      </summary>
      <div className="menu-celular superficie-normal">{children}</div>
    </details>
  );
}
