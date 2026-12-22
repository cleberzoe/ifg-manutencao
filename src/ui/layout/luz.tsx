"use client";

import { useEffect } from "react";

/** Guarda a posição do ponteiro no botão ou cartão sob ele, para o reflexo do Liquid Glass. */
export function Luz() {
  useEffect(() => {
    if (!matchMedia("(pointer: fine)").matches) return;
    const mover = (e: PointerEvent) => {
      if (document.documentElement.dataset.visual !== "liquid" || !(e.target instanceof Element)) return;
      const alvo = e.target.closest<HTMLElement>(".botao, .cartao-link");
      if (!alvo) return;
      const r = alvo.getBoundingClientRect();
      alvo.style.setProperty("--luz-x", `${e.clientX - r.left}px`);
      alvo.style.setProperty("--luz-y", `${e.clientY - r.top}px`);
    };
    document.addEventListener("pointermove", mover, { passive: true });
    return () => document.removeEventListener("pointermove", mover);
  }, []);
  return null;
}
