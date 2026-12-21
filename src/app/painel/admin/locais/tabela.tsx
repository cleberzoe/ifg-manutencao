"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ChevronRight } from "lucide-react";
import { Botao } from "@/ui/components/botao";
import { cn } from "@/core/util";

export interface LinhaLocal {
  id: string;
  paiId: string | null;
  nome: string;
  codigo: string;
  tipo: string;
  rotuloTipo: string;
  nivel: number;
  ativo: boolean;
  /** Quantos locais ficam dentro deste, em qualquer nível. */
  dentro: number;
}

const CHAVE = "locais:abertos";

/** destaque: local recém-salvo ou duplicado; a lista abre até ele e o mostra. */
export function TabelaLocais({ linhas, destaque }: { linhas: LinhaLocal[]; destaque?: string }) {
  const [abertos, setAbertos] = useState<Set<string>>(new Set());
  const comFilhos = useMemo(() => linhas.filter((l) => l.dentro > 0).map((l) => l.id), [linhas]);
  const porId = useMemo(() => new Map(linhas.map((l) => [l.id, l])), [linhas]);

  // Lembra o que estava aberto neste navegador
  useEffect(() => {
    try {
      const salvo = new Set(JSON.parse(localStorage.getItem(CHAVE) ?? "[]") as string[]);
      let pai = destaque ? porId.get(destaque) : undefined;
      if (pai && pai.dentro > 0) salvo.add(pai.id);
      while (pai?.paiId) {
        salvo.add(pai.paiId);
        pai = porId.get(pai.paiId);
      }
      setAbertos(salvo);
    } catch {}
  }, [destaque, porId]);
  const mudar = (novo: Set<string>) => {
    setAbertos(novo);
    try {
      localStorage.setItem(CHAVE, JSON.stringify([...novo]));
    } catch {}
  };
  const alternar = (id: string) => {
    const novo = new Set(abertos);
    if (novo.has(id)) novo.delete(id);
    else novo.add(id);
    mudar(novo);
  };

  const visivel = (l: LinhaLocal) => {
    let pai = l.paiId ? porId.get(l.paiId) : undefined;
    while (pai) {
      if (!abertos.has(pai.id)) return false;
      pai = pai.paiId ? porId.get(pai.paiId) : undefined;
    }
    return true;
  };
  const tudoAberto = comFilhos.length > 0 && comFilhos.every((id) => abertos.has(id));

  return (
    <>
      {comFilhos.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-2">
          <Botao variante="secundario" onClick={() => mudar(new Set(comFilhos))} disabled={tudoAberto}>
            Expandir tudo
          </Botao>
          <Botao variante="secundario" onClick={() => mudar(new Set())} disabled={abertos.size === 0}>
            Recolher tudo
          </Botao>
        </div>
      )}
      <div className="overflow-x-auto rounded-lg border border-borda bg-superficie">
        <table className="w-full text-left">
          <caption className="sr-only">Locais em ordem hierárquica. Use os botões ao lado do nome para mostrar ou esconder os locais de dentro.</caption>
          <thead className="border-b border-borda bg-bg-sutil text-sm">
            <tr>
              <th scope="col" className="px-4 py-3">Local</th>
              <th scope="col" className="px-4 py-3">Código</th>
              <th scope="col" className="px-4 py-3">Tipo</th>
              <th scope="col" className="px-4 py-3"><span className="sr-only">Ações</span></th>
            </tr>
          </thead>
          <tbody>
            {linhas.filter(visivel).map((l) => {
              const aberto = abertos.has(l.id);
              return (
                <tr key={l.id} className={cn("border-b border-borda last:border-0", !l.ativo && "text-texto-suave", l.id === destaque && "bg-primaria-sutil")}>
                  <td className="px-4 py-1">
                    <div style={{ paddingLeft: `${l.nivel * 1.5}rem` }} className="flex items-center gap-1">
                      {l.dentro > 0 ? (
                        <button
                          type="button"
                          onClick={() => alternar(l.id)}
                          aria-expanded={aberto}
                          className="-ml-2 inline-flex min-h-11 items-center gap-1 rounded-md px-2 text-left hover:bg-bg-sutil"
                        >
                          <ChevronRight aria-hidden className={cn("size-5 shrink-0 transition-transform motion-reduce:transition-none", aberto && "rotate-90")} />
                          <span className={cn(l.nivel === 0 && "font-semibold")}>{l.nome}</span>
                          <span className="sr-only">, {aberto ? "recolher" : "expandir"}</span>
                        </button>
                      ) : (
                        <span className={cn("inline-flex min-h-11 items-center pl-5", l.nivel === 0 && "font-semibold")}>{l.nome}</span>
                      )}
                      {!l.ativo && <span className="text-sm">(desativado)</span>}
                      {l.dentro > 0 && !aberto && (
                        <span className="text-sm text-texto-suave">
                          ({l.dentro} {l.dentro === 1 ? "local" : "locais"} dentro)
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-1 font-semibold tabular-nums">{l.codigo}</td>
                  <td className="px-4 py-1 text-sm">{l.rotuloTipo}</td>
                  <td className="px-4 py-1">
                    <div className="flex justify-end gap-1">
                      {l.tipo !== "AMBIENTE" && (
                        <Link href={`/painel/admin/locais/novo?pai=${l.id}`} className="inline-flex min-h-11 shrink-0 items-center whitespace-nowrap px-2 text-sm">
                          Adicionar dentro<span className="sr-only"> de {l.nome}</span>
                        </Link>
                      )}
                      <Link href={`/painel/admin/locais/${l.id}`} className="inline-flex min-h-11 shrink-0 items-center whitespace-nowrap px-2 text-sm">
                        Editar<span className="sr-only"> {l.nome}</span>
                      </Link>
                      <Link href={`/painel/admin/locais/${l.id}/duplicar`} className="inline-flex min-h-11 shrink-0 items-center whitespace-nowrap px-2 text-sm">
                        Duplicar<span className="sr-only"> {l.nome}</span>
                      </Link>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
