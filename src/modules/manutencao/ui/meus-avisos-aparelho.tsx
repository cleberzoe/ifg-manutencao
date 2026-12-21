"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { meusAvisosNoAparelho } from "./fila-offline";

/** Avisos enviados por este aparelho (guardados só no navegador). */
export function MeusAvisosAparelho() {
  const [lista, setLista] = useState<ReturnType<typeof meusAvisosNoAparelho>>([]);
  useEffect(() => setLista(meusAvisosNoAparelho()), []);
  if (!lista.length) return null;
  return (
    <section aria-labelledby="meus-aparelho">
      <h2 id="meus-aparelho" className="mb-2 text-lg font-semibold">
        Enviados deste aparelho
      </h2>
      <ul className="divide-y divide-borda rounded-lg border border-borda bg-superficie">
        {lista.map((a) => (
          <li key={a.protocolo}>
            <Link href={`/acompanhar/${a.protocolo}?chave=${a.chave}`} className="flex min-h-12 items-center justify-between px-4 py-2 no-underline">
              <span className="font-semibold tabular-nums">{a.protocolo}</span>
              <span className="text-sm text-texto-suave">{new Date(a.em).toLocaleDateString("pt-BR")}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
