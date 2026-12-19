"use client";

import { Contrast, Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";

/** Alto contraste e tema claro/escuro. Lembra a escolha no navegador. */
export function Preferencias() {
  const [contraste, setContraste] = useState(false);
  const [tema, setTema] = useState<"sistema" | "claro" | "escuro">("sistema");

  useEffect(() => {
    setContraste(localStorage.getItem("contraste") === "alto");
    setTema((localStorage.getItem("tema") as typeof tema) ?? "sistema");
  }, []);

  useEffect(() => {
    const r = document.documentElement;
    if (contraste) r.dataset.contraste = "alto";
    else delete r.dataset.contraste;
    localStorage.setItem("contraste", contraste ? "alto" : "normal");
  }, [contraste]);

  useEffect(() => {
    const r = document.documentElement;
    if (tema === "sistema") delete r.dataset.tema;
    else r.dataset.tema = tema;
    localStorage.setItem("tema", tema);
  }, [tema]);

  const escuro = tema === "escuro";
  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        aria-pressed={contraste}
        onClick={() => setContraste((v) => !v)}
        className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md hover:bg-bg-sutil"
        title="Alto contraste"
      >
        <Contrast aria-hidden className="size-5" />
        <span className="sr-only">Alto contraste</span>
      </button>
      <button
        type="button"
        aria-pressed={escuro}
        onClick={() => setTema(escuro ? "claro" : "escuro")}
        className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md hover:bg-bg-sutil"
        title={escuro ? "Usar tema claro" : "Usar tema escuro"}
      >
        {escuro ? <Sun aria-hidden className="size-5" /> : <Moon aria-hidden className="size-5" />}
        <span className="sr-only">Tema escuro</span>
      </button>
    </div>
  );
}

/** Script inline para aplicar o tema antes da pintura (evita "piscar"). */
export const scriptTema = `try{var c=localStorage.getItem('contraste');if(c==='alto')document.documentElement.dataset.contraste='alto';var t=localStorage.getItem('tema');if(t==='claro'||t==='escuro')document.documentElement.dataset.tema=t;}catch(e){}`;
