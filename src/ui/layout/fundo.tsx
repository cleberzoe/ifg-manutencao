"use client";

import { usePathname } from "next/navigation";

/** Área do sistema: no Liquid Glass cada uma tem sua combinação de cores, e a troca é gradual. */
function areaDe(caminho: string) {
  if (/^\/(painel\/manutencao|avisar|acompanhar)/.test(caminho)) return "manutencao";
  if (caminho.startsWith("/painel/contratos")) return "contratos";
  if (caminho.startsWith("/painel/admin")) return "admin";
  return "inicio";
}

// Mapa de deslocamento da lente: vermelho desloca na horizontal, azul na vertical; o centro
// (cinza médio, com borda suave) não desloca nada.
const MAPA = `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="60"><defs><linearGradient id="x"><stop stop-color="#f00"/><stop offset="1" stop-color="#000"/></linearGradient><linearGradient id="y" x2="0" y2="1"><stop stop-color="#00f"/><stop offset="1" stop-color="#000"/></linearGradient><filter id="d"><feGaussianBlur stdDeviation="5"/></filter></defs><rect width="1200" height="60" fill="url(#x)"/><rect width="1200" height="60" fill="url(#y)" style="mix-blend-mode:screen"/><rect x="9" y="9" width="1182" height="42" rx="21" fill="#800080" filter="url(#d)"/></svg>`,
)}`;

export function Fundo() {
  const caminho = usePathname();
  return (
    <>
      <div className="fundo" data-area={areaDe(caminho)} aria-hidden>
        <i />
        <i />
        <i />
      </div>
      <svg aria-hidden width="0" height="0" className="absolute">
        <filter id="lente" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feImage href={MAPA} x="0" y="0" width="100%" height="100%" preserveAspectRatio="none" result="mapa" />
          <feDisplacementMap in="SourceGraphic" in2="mapa" scale="36" xChannelSelector="R" yChannelSelector="B" />
        </filter>
      </svg>
    </>
  );
}
