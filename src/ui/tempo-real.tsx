"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { EventoTempoReal } from "@/core/tempo-real";

type Ouvinte = (e: EventoTempoReal) => void;
const Ctx = createContext<{ assinar: (o: Ouvinte) => () => void; conectado: boolean | null } | null>(null);

/**
 * Conexão única de tempo real (SSE) para a área da equipe. Quando chega uma
 * mudança, atualiza os dados da página sem recarregar e mostra um aviso curto.
 */
export function ProvedorTempoReal({ usuarioId, children }: { usuarioId: string; children: ReactNode }) {
  const router = useRouter();
  const ouvintes = useRef(new Set<Ouvinte>());
  const [conectado, setConectado] = useState<boolean | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const refresh = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    const es = new EventSource("/api/tempo-real");
    es.onopen = () => setConectado(true);
    es.onerror = () => setConectado(false);
    es.addEventListener("mudanca", (m) => {
      const e = JSON.parse((m as MessageEvent).data) as EventoTempoReal;
      ouvintes.current.forEach((o) => o(e));
      // Junta várias mudanças seguidas num só refresh
      clearTimeout(refresh.current);
      refresh.current = setTimeout(() => router.refresh(), 150);
      if (e.por !== usuarioId && e.resumo) {
        setAviso(e.resumo);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setAviso(null), 6000);
      }
    });
    return () => es.close();
  }, [router, usuarioId]);

  return (
    <Ctx.Provider value={{ assinar: (o) => (ouvintes.current.add(o), () => ouvintes.current.delete(o)), conectado }}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed right-4 bottom-4 z-50 max-w-sm">
        {aviso && <div className="pointer-events-auto rounded-md border border-borda bg-cinza-900 px-4 py-3 text-sm text-white shadow-lg">Atualizado agora: {aviso}</div>}
      </div>
    </Ctx.Provider>
  );
}

export function useTempoReal(o: Ouvinte) {
  const ctx = useContext(Ctx);
  const ref = useRef(o);
  ref.current = o;
  useEffect(() => ctx?.assinar((e) => ref.current(e)), [ctx]);
  return ctx?.conectado ?? null;
}

export function IndicadorConexao() {
  const conectado = useTempoReal(() => {});
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-texto-suave" title={conectado ? "Recebendo atualizações em tempo real" : "Reconectando…"}>
      <span aria-hidden className={`size-2 rounded-full ${conectado ? "bg-verde-500" : "bg-cinza-400"}`} />
      {conectado ? "Ao vivo" : conectado === null ? "Conectando" : "Reconectando"}
    </span>
  );
}
