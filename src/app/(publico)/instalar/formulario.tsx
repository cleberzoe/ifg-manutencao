"use client";

import { useAcao } from "@/ui/usar-acao";
import { Botao } from "@/ui/components/botao";
import { Campo } from "@/ui/components/campo";
import { CampoSenha } from "@/ui/components/campo-senha";
import { Aviso } from "@/ui/components/aviso";
import type { EstadoForm } from "@/core/acoes";
import { instalarAcao } from "./acoes";

export function FormularioInstalacao() {
  const [estado, enviar, pendente] = useAcao<EstadoForm>(instalarAcao, {});
  const e = estado.erros ?? {};
  return (
    <form onSubmit={enviar} className="flex flex-col gap-4" noValidate>
      {estado.erro && <Aviso tipo="erro">{estado.erro}</Aviso>}
      <Campo rotulo="Código de instalação" name="codigo" type="password" autoComplete="off" erro={e.codigo} required ajuda="O mesmo valor que você colocou em CRON_SECRET na Vercel." />
      <Campo rotulo="Seu nome completo" name="nome" autoComplete="name" erro={e.nome} required />
      <Campo rotulo="E-mail" name="email" type="email" autoComplete="username" erro={e.email} required />
      <CampoSenha rotulo="Senha" name="senha" autoComplete="new-password" erro={e.senha} required ajuda="Pelo menos 10 caracteres, com letras e números." />
      <CampoSenha rotulo="Repita a senha" name="confirmacao" autoComplete="new-password" erro={e.confirmacao} required />
      <Botao type="submit" tamanho="lg" disabled={pendente}>
        {pendente ? "Criando…" : "Criar conta de administrador"}
      </Botao>
    </form>
  );
}
