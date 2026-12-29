"use client";

import { useId, useState, type InputHTMLAttributes } from "react";
import { Eye, EyeOff } from "lucide-react";
import { cn } from "@/core/util";
import { controle, descrito, Moldura, type Base } from "./campo";

/** Campo de senha com o botão do olho, que mostra ou esconde o que foi digitado. */
export function CampoSenha({ rotulo, ajuda, erro, opcional, className, id, ...props }: Base & Omit<InputHTMLAttributes<HTMLInputElement>, "type">) {
  const gerado = useId();
  const cid = id ?? gerado;
  const [visivel, setVisivel] = useState(false);
  const Icone = visivel ? EyeOff : Eye;
  const acao = visivel ? "Ocultar senha" : "Mostrar senha";
  return (
    <Moldura id={cid} rotulo={rotulo} ajuda={ajuda} erro={erro} opcional={opcional}>
      <div className="relative">
        <input
          id={cid}
          type={visivel ? "text" : "password"}
          aria-invalid={erro ? true : undefined}
          aria-describedby={descrito(cid, ajuda, erro)}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          // O Edge desenha um olho próprio; some para não ficarem dois
          className={cn(controle, "pr-12 [&::-ms-reveal]:hidden", className)}
          {...props}
        />
        <button
          type="button"
          aria-controls={cid}
          title={acao}
          onClick={() => setVisivel((v) => !v)}
          className="absolute inset-y-0 right-0 flex w-11 cursor-pointer items-center justify-center rounded-md text-texto-suave hover:text-texto"
        >
          <Icone aria-hidden className="size-5" />
          <span className="sr-only">{acao}</span>
        </button>
      </div>
    </Moldura>
  );
}
