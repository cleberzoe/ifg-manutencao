"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/core/util";

export interface GrupoMenu {
  id: string;
  nome: string;
  itens: { rotulo: string; href: string; icone: ReactNode }[];
}

export function MenuLateral({ grupos }: { grupos: GrupoMenu[] }) {
  const atual = usePathname();
  // Marca só o item mais específico que corresponde ao endereço atual
  const hrefs = grupos.flatMap((g) => g.itens.map((i) => i.href));
  const melhor = hrefs.filter((h) => atual === h || atual.startsWith(h + "/")).sort((a, b) => b.length - a.length)[0];
  const ativo = (href: string) => href === melhor;
  return (
    <nav aria-label="Menu principal" className="flex flex-col gap-6">
      {grupos.map((g) => (
        <div key={g.id}>
          <p className="mb-1 px-3 text-sm font-bold text-texto-suave">{g.nome}</p>
          <ul className="flex flex-col">
            {g.itens.map((i) => (
              <li key={i.href}>
                <Link
                  href={i.href}
                  aria-current={ativo(i.href) ? "page" : undefined}
                  className={cn(
                    "flex min-h-11 items-center gap-3 rounded-md px-3 text-texto no-underline hover:bg-bg-sutil",
                    ativo(i.href) && "bg-primaria-sutil font-semibold text-primaria shadow-[inset_3px_0_0_var(--primaria)]",
                  )}
                >
                  {i.icone}
                  {i.rotulo}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}
