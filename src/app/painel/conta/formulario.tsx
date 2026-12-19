"use client";

import { useAcao } from "@/ui/usar-acao";
import { Botao } from "@/ui/components/botao";
import { Campo } from "@/ui/components/campo";
import { Aviso } from "@/ui/components/aviso";
import type { EstadoForm } from "@/core/acoes";
import { trocarSenha } from "./acoes";

export function FormularioSenha() {
  const [estado, acao, pendente] = useAcao<EstadoForm>(trocarSenha, {});
  return (
    <form onSubmit={acao} className="flex max-w-md flex-col gap-4">
      {estado.ok && <Aviso tipo="sucesso">{estado.mensagem}</Aviso>}
      <Campo rotulo="Senha atual" name="atual" type="password" autoComplete="current-password" erro={estado.erros?.atual} />
      <Campo
        rotulo="Nova senha"
        name="nova"
        type="password"
        autoComplete="new-password"
        ajuda="Pelo menos 10 caracteres, com letras e números."
        erro={estado.erros?.nova}
      />
      <Campo rotulo="Repita a nova senha" name="confirmacao" type="password" autoComplete="new-password" erro={estado.erros?.confirmacao} />
      <Botao type="submit" disabled={pendente} className="self-start">
        {pendente ? "Salvando…" : "Salvar nova senha"}
      </Botao>
    </form>
  );
}
