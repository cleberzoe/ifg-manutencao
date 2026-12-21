"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { enviarPendentes, lembrarAviso, type ResultadoEnvio } from "./fila-offline";

/** Envia avisos guardados sem internet assim que a conexão volta. */
export function EnviarPendentes() {
  const [enviados, setEnviados] = useState<ResultadoEnvio[]>([]);
  useEffect(() => {
    const tentar = async () => {
      const r = await enviarPendentes();
      if (r.length) {
        r.forEach(lembrarAviso);
        setEnviados((v) => [...v, ...r]);
      }
    };
    tentar();
    window.addEventListener("online", tentar);
    return () => window.removeEventListener("online", tentar);
  }, []);
  if (!enviados.length) return null;
  return (
    <div role="status" className="mx-auto mt-4 max-w-3xl px-4">
      <div className="rounded-md border-l-4 border-sucesso-borda bg-sucesso-sutil p-4 text-sm text-sucesso">
        <p className="font-semibold">A internet voltou e enviamos seu aviso guardado.</p>
        <ul className="mt-1">
          {enviados.map((e) => (
            <li key={e.protocolo}>
              Protocolo <Link href={`/acompanhar/${e.protocolo}?chave=${e.chave}`}>{e.protocolo}</Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
