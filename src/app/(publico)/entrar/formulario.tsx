"use client";

import { useActionState } from "react";
import { Botao } from "@/ui/components/botao";
import { Campo } from "@/ui/components/campo";
import { Aviso } from "@/ui/components/aviso";
import { entrarLocal, type EstadoLogin } from "./acoes";

export function FormularioLocal({ voltar }: { voltar: string }) {
  const [estado, acao, pendente] = useActionState<EstadoLogin, FormData>(entrarLocal, {});
  return (
    <form action={acao} className="flex flex-col gap-4" noValidate>
      {estado.erro && <Aviso tipo="erro">{estado.erro}</Aviso>}
      <input type="hidden" name="voltar" value={voltar} />
      <Campo rotulo="E-mail" name="email" type="email" autoComplete="username" required defaultValue={estado.email} />
      <Campo rotulo="Senha" name="senha" type="password" autoComplete="current-password" required />
      <Botao type="submit" disabled={pendente} tamanho="lg">
        {pendente ? "Entrando…" : "Entrar"}
      </Botao>
    </form>
  );
}
