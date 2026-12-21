"use client";

import { Contrast, Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";

/** Alto contraste e tema claro/escuro. Lembra a escolha no navegador. */
export function Preferencias() {
  const [contraste, setContraste] = useState(false);
  const [escuro, setEscuro] = useState(false);

  // Lê o que já está aplicado na página (o script do <head> aplica antes da pintura)
  useEffect(() => {
    setContraste(document.documentElement.dataset.contraste === "alto");
    setEscuro(temaEfetivo() === "escuro");
    // Quem não escolheu segue o sistema: acompanha se o sistema mudar
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const seguir = () => {
      if (!document.documentElement.dataset.tema) setEscuro(mq.matches);
    };
    mq.addEventListener("change", seguir);
    return () => mq.removeEventListener("change", seguir);
  }, []);

  const alternarContraste = () => {
    const novo = !contraste;
    setContraste(novo);
    const r = document.documentElement;
    if (novo) r.dataset.contraste = "alto";
    else delete r.dataset.contraste;
    try {
      localStorage.setItem("contraste", novo ? "alto" : "normal");
    } catch {}
  };

  // Sempre troca para o oposto do que está na tela, inclusive quando o tema vem do sistema
  const alternarTema = () => {
    const novo = escuro ? "claro" : "escuro";
    setEscuro(!escuro);
    document.documentElement.dataset.tema = novo;
    try {
      localStorage.setItem("tema", novo);
    } catch {}
  };

  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        aria-pressed={contraste}
        onClick={alternarContraste}
        className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md hover:bg-bg-sutil"
        title="Alto contraste"
      >
        <Contrast aria-hidden className="size-5" />
        <span className="sr-only">Alto contraste</span>
      </button>
      <button
        type="button"
        aria-pressed={escuro}
        onClick={alternarTema}
        className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md hover:bg-bg-sutil"
        title={escuro ? "Usar tema claro" : "Usar tema escuro"}
      >
        {escuro ? <Sun aria-hidden className="size-5" /> : <Moon aria-hidden className="size-5" />}
        <span className="sr-only">Tema escuro</span>
      </button>
    </div>
  );
}

function temaEfetivo(): "claro" | "escuro" {
  const t = document.documentElement.dataset.tema;
  if (t === "claro" || t === "escuro") return t;
  return matchMedia("(prefers-color-scheme: dark)").matches ? "escuro" : "claro";
}

/** Script inline para aplicar o tema antes da pintura (evita "piscar"). */
export const scriptTema = `try{var c=localStorage.getItem('contraste');if(c==='alto')document.documentElement.dataset.contraste='alto';var t=localStorage.getItem('tema');if(t==='claro'||t==='escuro')document.documentElement.dataset.tema=t;}catch(e){}`;
