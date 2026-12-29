"use client";

import { useAcao } from "@/ui/usar-acao";
import { Botao } from "@/ui/components/botao";
import { CampoSenha } from "@/ui/components/campo-senha";
import { Aviso } from "@/ui/components/aviso";
import type { EstadoForm } from "@/core/acoes";
import { redefinirSenhaAcao } from "./acoes";

export function FormularioNovaSenha({ codigo }: { codigo: string }) {
  const [estado, enviar, pendente] = useAcao<EstadoForm>(redefinirSenhaAcao, {});
  const e = estado.erros ?? {};
  return (
    <form onSubmit={enviar} className="flex flex-col gap-4" noValidate>
      {estado.erro && <Aviso tipo="erro">{estado.erro}</Aviso>}
      <input type="hidden" name="codigo" value={codigo} />
      <CampoSenha rotulo="Nova senha" name="nova" autoComplete="new-password" required erro={e.nova} ajuda="Pelo menos 10 caracteres, com letras e números." />
      <CampoSenha rotulo="Repita a nova senha" name="confirmacao" autoComplete="new-password" required erro={e.confirmacao} />
      <Botao type="submit" disabled={pendente} tamanho="lg">
        {pendente ? "Salvando…" : "Salvar nova senha"}
      </Botao>
    </form>
  );
}
