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
    <nav aria-label="Menu principal" className="flex flex-col gap-5">
      {grupos.map((g) => (
        <div key={g.id}>
          <p className="mb-1 px-3 text-xs font-medium text-texto-suave">{g.nome}</p>
          <ul className="flex flex-col">
            {g.itens.map((i) => (
              <li key={i.href}>
                <Link
                  href={i.href}
                  aria-current={ativo(i.href) ? "page" : undefined}
                  className={cn(
                    "flex min-h-10 items-center gap-3 rounded-md px-3 text-[0.9375rem] text-texto-suave no-underline transition-colors hover:bg-neutro-sutil hover:text-texto [&_svg]:size-[1.125rem]",
                    ativo(i.href) && "bg-neutro-sutil font-medium text-texto [&_svg]:text-primaria",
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
