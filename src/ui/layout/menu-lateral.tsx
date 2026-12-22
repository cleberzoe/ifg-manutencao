"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";

export interface GrupoMenu {
  id: string;
  nome: string;
  itens: { rotulo: string; href: string; icone: ReactNode }[];
}

/** Marca o item no instante do clique, sem esperar o servidor responder. */
function Carregando() {
  return useLinkStatus().pending ? <span data-indo hidden /> : null;
}

/**
 * Busca a tela inteira quando o ponteiro ou o foco para no item: até o clique,
 * os dados já estão a caminho. A pequena espera evita buscar tudo ao passar por cima do menu.
 */
function ItemMenu({ href, ativo, children }: { href: string; ativo: boolean; children: ReactNode }) {
  const [antecipar, setAntecipar] = useState(false);
  const espera = useRef<ReturnType<typeof setTimeout>>(undefined);
  const chegar = () => {
    clearTimeout(espera.current);
    espera.current = setTimeout(() => setAntecipar(true), 50);
  };
  const sair = () => {
    clearTimeout(espera.current);
    setAntecipar(false);
  };
  useEffect(() => () => clearTimeout(espera.current), []);
  return (
    <Link
      href={href}
      prefetch={antecipar && !ativo ? true : null}
      onPointerEnter={chegar}
      onPointerLeave={sair}
      onFocus={chegar}
      onBlur={sair}
      aria-current={ativo ? "page" : undefined}
      className="item-menu flex min-h-10 items-center gap-3 px-3 text-[0.9375rem] text-texto-suave no-underline [&_svg]:size-[1.125rem]"
    >
      {children}
      <Carregando />
    </Link>
  );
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
                <ItemMenu href={i.href} ativo={ativo(i.href)}>
                  {i.icone}
                  {i.rotulo}
                </ItemMenu>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}
