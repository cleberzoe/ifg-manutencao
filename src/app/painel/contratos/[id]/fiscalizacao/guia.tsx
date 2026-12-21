"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

async function copiarTexto(t: string) {
  try {
    await navigator.clipboard.writeText(t);
    return true;
  } catch {
    return false;
  }
}

/** Botão de copiar um valor. O nome acessível diz o que é copiado. */
export function BotaoCopiar({ valor, rotulo }: { valor: string; rotulo: string }) {
  const [feito, setFeito] = useState<"" | "ok" | "erro">("");
  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        onClick={async () => {
          setFeito((await copiarTexto(valor)) ? "ok" : "erro");
          setTimeout(() => setFeito(""), 2500);
        }}
        className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-md border border-borda-controle/60 bg-superficie px-3 text-sm font-medium hover:bg-bg-sutil"
      >
        {feito === "ok" ? <Check aria-hidden className="size-4 text-sucesso" /> : <Copy aria-hidden className="size-4" />}
        Copiar<span className="sr-only"> {rotulo}</span>
      </button>
      <span aria-live="polite" className="text-sm text-texto-suave">
        {feito === "ok" ? "Copiado" : feito === "erro" ? "Selecione e copie com Ctrl+C" : ""}
      </span>
    </span>
  );
}

export function CopiarTudo({ texto }: { texto: string }) {
  const [msg, setMsg] = useState("");
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={async () => setMsg((await copiarTexto(texto)) ? "Resumo copiado." : "Não consegui copiar. Selecione o texto e copie com Ctrl+C.")}
        className="inline-flex min-h-11 items-center gap-2 rounded-md bg-primaria px-4 py-2 font-medium text-primaria-texto hover:bg-primaria-hover"
      >
        <Copy aria-hidden className="size-4" /> Copiar tudo
      </button>
      <span aria-live="polite" className="text-sm text-texto-suave">
        {msg}
      </span>
    </div>
  );
}
