"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { EventoTempoReal } from "@/core/tempo-real";

type Ouvinte = (e: EventoTempoReal) => void;
const Ctx = createContext<{ assinar: (o: Ouvinte) => () => void; conectado: boolean | null } | null>(null);

/**
 * Conexão única de tempo real para a área da equipe. Quando chega uma
 * mudança, atualiza os dados da página sem recarregar e mostra um aviso curto.
 * Modo "sse": conexão contínua. Modo "consulta": pergunta ao servidor a cada 10 s
 * (só com a aba visível), para hospedagens sem servidor contínuo.
 */
const INTERVALO_CONSULTA = 10_000;

export function ProvedorTempoReal({ usuarioId, modo = "sse", children }: { usuarioId: string; modo?: "sse" | "consulta"; children: ReactNode }) {
  const router = useRouter();
  const ouvintes = useRef(new Set<Ouvinte>());
  const [conectado, setConectado] = useState<boolean | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const refresh = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    const receber = (e: EventoTempoReal) => {
      ouvintes.current.forEach((o) => o(e));
      // Junta várias mudanças seguidas num só refresh
      clearTimeout(refresh.current);
      refresh.current = setTimeout(() => router.refresh(), 150);
      if (e.por !== usuarioId && e.resumo) {
        setAviso(e.resumo);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setAviso(null), 6000);
      }
    };

    if (modo === "sse") {
      const es = new EventSource("/api/tempo-real");
      es.onopen = () => setConectado(true);
      es.onerror = () => setConectado(false);
      es.addEventListener("mudanca", (m) => receber(JSON.parse((m as MessageEvent).data) as EventoTempoReal));
      return () => es.close();
    }

    let desde: string | null = null;
    let ativo = true;
    let proxima: ReturnType<typeof setTimeout> | undefined;
    const consultar = async () => {
      clearTimeout(proxima);
      if (!ativo) return;
      if (document.visibilityState === "visible") {
        try {
          const r = await fetch(`/api/tempo-real/eventos${desde ? `?desde=${desde}` : ""}`, { cache: "no-store" });
          if (!r.ok) throw new Error(String(r.status));
          const j = (await r.json()) as { ultimo: string; eventos: EventoTempoReal[] };
          if (desde) j.eventos.forEach(receber);
          desde = j.ultimo;
          setConectado(true);
        } catch {
          setConectado(false);
        }
      }
      if (ativo) proxima = setTimeout(consultar, INTERVALO_CONSULTA);
    };
    const aoVoltar = () => document.visibilityState === "visible" && consultar();
    document.addEventListener("visibilitychange", aoVoltar);
    consultar();
    return () => {
      ativo = false;
      clearTimeout(proxima);
      document.removeEventListener("visibilitychange", aoVoltar);
    };
  }, [router, usuarioId, modo]);

  return (
    <Ctx.Provider value={{ assinar: (o) => (ouvintes.current.add(o), () => ouvintes.current.delete(o)), conectado }}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed right-4 bottom-4 z-50 max-w-sm">
        {aviso && <div className="entrada pointer-events-auto rounded-lg border border-white/20 bg-cinza-900 px-4 py-3 text-sm text-white shadow-lg">Atualizado agora: {aviso}</div>}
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
