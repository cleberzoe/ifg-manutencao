"use client";

import { Contrast, Moon, Palette, Sun } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { cn } from "@/core/util";

type Visual = "ifg" | "liquid";
type Tema = "sistema" | "claro" | "escuro";

const VISUAIS: { id: Visual; nome: string }[] = [
  { id: "ifg", nome: "IFG" },
  { id: "liquid", nome: "Liquid Glass" },
];
const TEMAS: { id: Tema; nome: string }[] = [
  { id: "claro", nome: "Claro" },
  { id: "escuro", nome: "Escuro" },
  { id: "sistema", nome: "Automático" },
];

function guardar(chave: string, valor: string | null) {
  try {
    if (valor === null) localStorage.removeItem(chave);
    else localStorage.setItem(chave, valor);
  } catch {}
}

const raiz = () => document.documentElement;
const sistemaEscuro = () => matchMedia("(prefers-color-scheme: dark)").matches;

/** Aplica a mudança com a nova aparência se abrindo a partir do elemento clicado. */
function comTransicao(origem: Element | null, mudar: () => void) {
  const parado = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!origem || parado || !document.startViewTransition) return mudar();
  const r = origem.getBoundingClientRect();
  const x = r.left + r.width / 2;
  const y = r.top + r.height / 2;
  const raio = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const t = document.startViewTransition(() => flushSync(mudar));
  t.ready
    .then(() =>
      raiz().animate(
        { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${raio}px at ${x}px ${y}px)`] },
        { duration: 520, easing: "cubic-bezier(0.22, 1, 0.36, 1)", pseudoElement: "::view-transition-new(root)" },
      ),
    )
    .catch(() => {});
}

/** Aparência: visual (IFG ou Liquid Glass), tema e alto contraste. Lembra a escolha no navegador. */
export function Preferencias() {
  const id = useId();
  const [visual, setVisual] = useState<Visual>("ifg");
  const [tema, setTema] = useState<Tema>("sistema");
  const [escuro, setEscuro] = useState(false);
  const [contraste, setContraste] = useState(false);
  const botao = useRef<HTMLButtonElement>(null);
  const painel = useRef<HTMLDivElement>(null);

  // Lê o que já está aplicado na página (o script do <head> aplica antes da pintura)
  useEffect(() => {
    const d = raiz().dataset;
    setVisual(d.visual === "liquid" ? "liquid" : "ifg");
    setTema(d.tema === "claro" || d.tema === "escuro" ? d.tema : "sistema");
    setEscuro(d.modo === "escuro");
    setContraste(d.contraste === "alto");
    // Quem não escolheu segue o sistema: acompanha se o sistema mudar
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const seguir = () => {
      if (raiz().dataset.tema) return;
      raiz().dataset.modo = mq.matches ? "escuro" : "claro";
      setEscuro(mq.matches);
    };
    mq.addEventListener("change", seguir);
    return () => mq.removeEventListener("change", seguir);
  }, []);

  const escolherVisual = (novo: Visual, origem: Element | null) =>
    comTransicao(origem, () => {
      raiz().dataset.visual = novo;
      guardar("visual", novo);
      setVisual(novo);
    });

  const escolherTema = (novo: Tema, origem: Element | null) =>
    comTransicao(origem, () => {
      const modo = novo === "sistema" ? (sistemaEscuro() ? "escuro" : "claro") : novo;
      if (novo === "sistema") delete raiz().dataset.tema;
      else raiz().dataset.tema = novo;
      raiz().dataset.modo = modo;
      guardar("tema", novo === "sistema" ? null : novo);
      setTema(novo);
      setEscuro(modo === "escuro");
    });

  const alternarContraste = () => {
    const novo = !contraste;
    setContraste(novo);
    if (novo) raiz().dataset.contraste = "alto";
    else delete raiz().dataset.contraste;
    guardar("contraste", novo ? "alto" : "normal");
  };

  // Abre logo abaixo do botão, sem sair da tela
  const posicionar = () => {
    if (!botao.current || !painel.current) return;
    const r = botao.current.getBoundingClientRect();
    painel.current.style.top = `${r.bottom + 10}px`;
    painel.current.style.right = `${Math.max(12, document.documentElement.clientWidth - r.right - 40)}px`;
  };

  const opcao = "flex cursor-pointer has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-foco";

  return (
    <div className="flex items-center gap-1">
      <button type="button" aria-pressed={contraste} onClick={alternarContraste} className="barra-botao max-sm:hidden" title="Alto contraste">
        <Contrast aria-hidden className="size-5" />
        <span className="sr-only">Alto contraste</span>
      </button>
      {/* Sempre troca para o oposto do que está na tela, inclusive quando o tema vem do sistema */}
      <button
        type="button"
        aria-pressed={escuro}
        onClick={(e) => escolherTema(escuro ? "claro" : "escuro", e.currentTarget)}
        className="barra-botao max-sm:hidden"
        title={escuro ? "Usar tema claro" : "Usar tema escuro"}
      >
        {escuro ? <Sun aria-hidden className="size-5" /> : <Moon aria-hidden className="size-5" />}
        <span className="sr-only">Tema escuro</span>
      </button>
      <button ref={botao} type="button" popoverTarget={id} onClick={posicionar} className="barra-botao" title="Aparência">
        <Palette aria-hidden className="size-5" />
        <span className="sr-only">Aparência</span>
      </button>

      <div ref={painel} id={id} popover="auto" className="aparencia vidro superficie-normal p-4">
        <div role="radiogroup" aria-labelledby={`${id}-v`}>
          <p id={`${id}-v`} className="mb-2 text-sm font-semibold">Visual</p>
          <div className="grid grid-cols-2 gap-2">
            {VISUAIS.map((v) => (
              <label key={v.id} className={cn(opcao, "flex-col gap-2 rounded-lg border-2 p-1.5 text-sm", visual === v.id ? "border-primaria font-semibold" : "border-transparent hover:bg-bg-sutil")}>
                <input type="radio" name={`${id}-visual`} className="sr-only" checked={visual === v.id} onChange={(e) => escolherVisual(v.id, e.target.closest("label"))} />
                <span aria-hidden className={`amostra amostra-${v.id}`} />
                <span className="px-1 pb-0.5">{v.nome}</span>
              </label>
            ))}
          </div>
        </div>
        <div role="radiogroup" aria-labelledby={`${id}-t`} className="mt-4">
          <p id={`${id}-t`} className="mb-2 text-sm font-semibold">Tema</p>
          <div className="grid grid-cols-3 gap-1 rounded-lg bg-neutro-sutil p-1">
            {TEMAS.map((t) => (
              <label key={t.id} className={cn(opcao, "min-h-10 items-center justify-center rounded-md text-sm", tema === t.id ? "bg-primaria font-semibold text-primaria-texto" : "hover:bg-bg-sutil")}>
                <input type="radio" name={`${id}-tema`} className="sr-only" checked={tema === t.id} onChange={(e) => escolherTema(t.id, e.target.closest("label"))} />
                {t.nome}
              </label>
            ))}
          </div>
        </div>
        <label className="mt-3 flex min-h-11 cursor-pointer items-center justify-between gap-3 text-sm font-semibold sm:hidden">
          Alto contraste
          <input type="checkbox" checked={contraste} onChange={alternarContraste} className="size-5 accent-primaria" />
        </label>
      </div>
    </div>
  );
}

/**
 * Script inline para aplicar a aparência antes da pintura (evita "piscar").
 * data-tema é a escolha da pessoa; data-modo é o que vale na tela (claro ou escuro).
 */
export const scriptTema = `(function(){var d=document.documentElement.dataset,l=function(k){try{return localStorage.getItem(k)}catch(e){return null}};if(l('contraste')==='alto')d.contraste='alto';var t=l('tema');if(t==='claro'||t==='escuro')d.tema=t;d.modo=d.tema||(matchMedia('(prefers-color-scheme: dark)').matches?'escuro':'claro');d.visual=l('visual')==='liquid'?'liquid':'ifg';if('userAgentData' in navigator)d.refracao='';})();`;
