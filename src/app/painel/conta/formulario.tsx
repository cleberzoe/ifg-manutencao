"use client";

import { useAcao } from "@/ui/usar-acao";
import { Botao } from "@/ui/components/botao";
import { CampoSenha } from "@/ui/components/campo-senha";
import { Aviso } from "@/ui/components/aviso";
import type { EstadoForm } from "@/core/acoes";
import { trocarSenha } from "./acoes";

export function FormularioSenha() {
  const [estado, acao, pendente] = useAcao<EstadoForm>(trocarSenha, {});
  return (
    <form onSubmit={acao} className="flex max-w-md flex-col gap-4">
      {estado.ok && <Aviso tipo="sucesso">{estado.mensagem}</Aviso>}
      <CampoSenha rotulo="Senha atual" name="atual" autoComplete="current-password" erro={estado.erros?.atual} />
      <CampoSenha
        rotulo="Nova senha"
        name="nova"
        autoComplete="new-password"
        ajuda="Pelo menos 10 caracteres, com letras e números."
        erro={estado.erros?.nova}
      />
      <CampoSenha rotulo="Repita a nova senha" name="confirmacao" autoComplete="new-password" erro={estado.erros?.confirmacao} />
      <Botao type="submit" disabled={pendente} className="self-start">
        {pendente ? "Salvando…" : "Salvar nova senha"}
      </Botao>
    </form>
  );
}
