"use client";

import { startTransition, useActionState, useCallback, useEffect, useRef, type FormEvent } from "react";

/**
 * Igual a useActionState, mas o formulário NÃO é limpo quando a ação devolve erro:
 * a pessoa corrige só o campo errado, sem digitar tudo de novo (WCAG 3.3.7).
 * Quando a ação dá certo (estado.ok), o formulário volta ao início.
 * Uso: const [estado, enviar, pendente] = useAcao(acao, {}); <form onSubmit={enviar}>
 */
export function useAcao<S extends object>(acao: (estado: S, form: FormData) => Promise<S>, inicial: S) {
  const [estado, despachar, pendente] = useActionState<S, FormData>(acao as (estado: Awaited<S>, form: FormData) => Promise<S>, inicial as Awaited<S>);
  const ref = useRef<HTMLFormElement | null>(null);
  useEffect(() => {
    if ((estado as { ok?: boolean }).ok) ref.current?.reset();
  }, [estado]);
  const enviar = useCallback(
    (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      ref.current = e.currentTarget;
      const dados = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
      startTransition(() => despachar(dados));
    },
    [despachar],
  );
  return [estado, enviar, pendente] as const;
}
