"use client";

import { useAcao } from "@/ui/usar-acao";
import { Botao, BotaoLink } from "@/ui/components/botao";
import { Campo } from "@/ui/components/campo";
import { Aviso } from "@/ui/components/aviso";
import type { EstadoForm } from "@/core/acoes";
import { salvarFornecedorAcao } from "./acoes";

export interface DadosFornecedor {
  id?: string;
  cnpj: string;
  razaoSocial: string;
  nomeFantasia: string;
  email: string;
  telefone: string;
  ativo: boolean;
}

export function FormularioFornecedor({ inicial }: { inicial: DadosFornecedor }) {
  const [estado, acao, pendente] = useAcao<EstadoForm>(salvarFornecedorAcao, {});
  const e = estado.erros ?? {};
  return (
    <form onSubmit={acao} className="flex max-w-2xl flex-col gap-4" noValidate>
      {inicial.id && <input type="hidden" name="id" value={inicial.id} />}
      {estado.erro && <Aviso tipo="erro">{estado.erro}</Aviso>}
      <Campo rotulo="CNPJ" name="cnpj" defaultValue={inicial.cnpj} erro={e.cnpj} inputMode="numeric" autoComplete="off" required ajuda="Com ou sem pontuação." />
      <Campo rotulo="Razão social" name="razaoSocial" defaultValue={inicial.razaoSocial} erro={e.razaoSocial} required />
      <Campo rotulo="Nome fantasia" name="nomeFantasia" defaultValue={inicial.nomeFantasia} erro={e.nomeFantasia} opcional ajuda="É o nome que aparece na atribuição dos chamados." />
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo rotulo="E-mail de contato" name="email" type="email" defaultValue={inicial.email} erro={e.email} opcional />
        <Campo rotulo="Telefone" name="telefone" type="tel" defaultValue={inicial.telefone} erro={e.telefone} opcional />
      </div>
      <label className="flex min-h-11 items-center gap-2">
        <input type="checkbox" name="ativo" defaultChecked={inicial.ativo} className="size-5 accent-[var(--primaria)]" />
        Ativo (pode receber chamados)
      </label>
      <div className="flex flex-wrap gap-3">
        <Botao type="submit" disabled={pendente}>
          {pendente ? "Salvando…" : "Salvar fornecedor"}
        </Botao>
        <BotaoLink href="/painel/admin/fornecedores" variante="secundario">
          Cancelar
        </BotaoLink>
      </div>
    </form>
  );
}
