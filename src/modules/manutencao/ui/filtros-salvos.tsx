"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { BookmarkPlus, X } from "lucide-react";

interface Salvo {
  nome: string;
  query: string;
}
const CHAVE = "gead-filtros-salvos";

/** Filtros favoritos, guardados neste navegador. */
export function FiltrosSalvos({ base }: { base: string }) {
  const sp = useSearchParams();
  const pathname = usePathname();
  const [salvos, setSalvos] = useState<Salvo[]>([]);
  const [nome, setNome] = useState("");
  const [nomeando, setNomeando] = useState(false);
  useEffect(() => setSalvos(JSON.parse(localStorage.getItem(CHAVE) ?? "[]")), []);
  const gravar = (l: Salvo[]) => {
    setSalvos(l);
    localStorage.setItem(CHAVE, JSON.stringify(l));
  };
  const atual = sp.toString();
  const padroes: Salvo[] = [
    { nome: "Abertos", query: "" },
    { nome: "Comigo", query: "responsavel=eu" },
    { nome: "Vencidos", query: "prazo=vencidos" },
    { nome: "Urgentes", query: "prioridade=URGENTE" },
    { nome: "Sem triagem", query: "status=RECEBIDO" },
  ];
  return (
    <nav aria-label="Filtros rápidos" className="mb-4 flex flex-wrap items-center gap-2">
      {[...padroes, ...salvos].map((f, i) => {
        const ativo = f.query === atual;
        return (
          <span key={`${f.nome}-${i}`} className="inline-flex items-center">
            <Link
              href={`${base}${f.query ? `?${f.query}` : ""}`}
              aria-current={ativo ? "page" : undefined}
              className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-semibold no-underline ${ativo ? "border-primaria bg-primaria text-primaria-texto" : "border-borda text-texto hover:border-primaria"}`}
            >
              {f.nome}
            </Link>
            {i >= padroes.length && (
              <button type="button" onClick={() => gravar(salvos.filter((s) => s !== f))} className="ml-0.5 inline-flex size-11 items-center justify-center rounded-full hover:bg-bg-sutil">
                <X aria-hidden className="size-4" />
                <span className="sr-only">Apagar filtro {f.nome}</span>
              </button>
            )}
          </span>
        );
      })}
      {atual && pathname === base && !salvos.some((s) => s.query === atual) && (
        nomeando ? (
          <form
            className="inline-flex items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (nome.trim()) gravar([...salvos, { nome: nome.trim(), query: atual }]);
              setNome("");
              setNomeando(false);
            }}
          >
            <label htmlFor="nome-filtro" className="sr-only">Nome do filtro</label>
            <input id="nome-filtro" autoFocus value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nome do filtro" className="min-h-11 rounded-md border border-borda-controle bg-superficie px-3 text-sm" />
            <button type="submit" className="min-h-11 rounded-md bg-primaria px-3 text-sm font-semibold text-primaria-texto">Salvar</button>
          </form>
        ) : (
          <button type="button" onClick={() => setNomeando(true)} className="inline-flex min-h-11 items-center gap-1 rounded-full px-3 text-sm font-semibold text-link hover:bg-bg-sutil">
            <BookmarkPlus aria-hidden className="size-4" /> Salvar este filtro
          </button>
        )
      )}
    </nav>
  );
}
