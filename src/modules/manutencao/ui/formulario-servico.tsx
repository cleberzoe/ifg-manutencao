"use client";

import { useActionState } from "react";
import type { EstadoForm } from "@/core/acoes";
import { Aviso } from "@/ui/components/aviso";
import { Botao, BotaoLink } from "@/ui/components/botao";
import { AreaTexto, Campo, Selecao } from "@/ui/components/campo";
import { salvarServicoAcao } from "../acoes-agenda";

export interface DadosServico {
  id?: string;
  nome: string;
  descricao: string;
  periodicidade: string;
  intervalo: number;
  inicio: string;
  duracaoMin: number;
  usuarioId: string;
  fornecedorId: string;
  contratoRef: string;
  checklist: string;
  ativo: boolean;
  localIds: string[];
}

export function FormularioServico({
  inicial,
  locais,
  tecnicos,
  fornecedores,
}: {
  inicial: DadosServico;
  locais: { id: string; rotulo: string; nivel: number; selecionavel: boolean }[];
  tecnicos: { id: string; nome: string }[];
  fornecedores: { id: string; nome: string }[];
}) {
  const [estado, acao, pendente] = useActionState<EstadoForm, FormData>(salvarServicoAcao, {});
  const e = estado.erros ?? {};
  return (
    <form action={acao} className="flex max-w-3xl flex-col gap-5">
      {Object.keys(e).length > 0 && <Aviso tipo="erro">Corrija os campos marcados abaixo.</Aviso>}
      {inicial.id && <input type="hidden" name="id" value={inicial.id} />}
      <Campo rotulo="Nome do serviço" name="nome" defaultValue={inicial.nome} erro={e.nome} placeholder="Ex.: Limpeza da caixa d'água" />
      <AreaTexto rotulo="Descrição" name="descricao" defaultValue={inicial.descricao} opcional rows={2} />
      <div className="grid gap-5 sm:grid-cols-3">
        <Campo rotulo="Repetir a cada" name="intervalo" type="number" min={1} max={60} defaultValue={inicial.intervalo} erro={e.intervalo} />
        <Selecao rotulo="Período" name="periodicidade" defaultValue={inicial.periodicidade}>
          <option value="DIARIA">dia(s)</option>
          <option value="SEMANAL">semana(s)</option>
          <option value="MENSAL">mês(es)</option>
          <option value="ANUAL">ano(s)</option>
        </Selecao>
        <Campo rotulo="Duração (minutos)" name="duracaoMin" type="number" min={15} step={15} defaultValue={inicial.duracaoMin} />
      </div>
      <Campo rotulo="Primeira vez em" name="inicio" type="datetime-local" defaultValue={inicial.inicio} erro={e.inicio} ajuda="As próximas datas são calculadas a partir desta. A agenda mostra os próximos 90 dias." />
      <fieldset className="rounded-lg border border-borda p-4">
        <legend className="px-1 font-semibold">Locais</legend>
        {e.localIds && <p className="mb-2 text-sm font-semibold text-perigo">{e.localIds}</p>}
        <div className="max-h-72 overflow-y-auto">
          {locais.map((l) =>
            l.selecionavel ? (
              <label key={l.id} className="flex min-h-11 cursor-pointer items-center gap-3" style={{ paddingLeft: `${l.nivel * 1.25}rem` }}>
                <input type="checkbox" name="localIds" value={l.id} defaultChecked={inicial.localIds.includes(l.id)} className="size-5 accent-[var(--primaria)]" />
                {l.rotulo}
              </label>
            ) : (
              <p key={l.id} className="mt-2 font-bold" style={{ paddingLeft: `${l.nivel * 1.25}rem` }}>
                {l.rotulo}
              </p>
            ),
          )}
        </div>
      </fieldset>
      <div className="grid gap-5 sm:grid-cols-2">
        <Selecao rotulo="Técnico responsável" name="usuarioId" defaultValue={inicial.usuarioId} opcional>
          <option value="">Ninguém (a definir)</option>
          {tecnicos.map((t) => (
            <option key={t.id} value={t.id}>{t.nome}</option>
          ))}
        </Selecao>
        <Selecao rotulo="Ou empresa terceirizada" name="fornecedorId" defaultValue={inicial.fornecedorId} opcional>
          <option value="">Nenhuma</option>
          {fornecedores.map((f) => (
            <option key={f.id} value={f.id}>{f.nome}</option>
          ))}
        </Selecao>
      </div>
      <Campo rotulo="Nº do contrato" name="contratoRef" defaultValue={inicial.contratoRef} opcional />
      <AreaTexto
        rotulo="Checklist"
        name="checklist"
        defaultValue={inicial.checklist}
        rows={5}
        opcional
        ajuda="Um item por linha. Cada ordem de serviço recebe uma cópia para marcar."
        placeholder={"Fechar o registro\nEsvaziar e escovar\nDesinfetar com hipoclorito\nAnotar a data na tampa"}
      />
      <label className="flex min-h-11 items-center gap-2">
        <input type="checkbox" name="ativo" defaultChecked={inicial.ativo} className="size-5 accent-[var(--primaria)]" />
        Ativo (gera ordens de serviço)
      </label>
      <div className="flex gap-3">
        <Botao type="submit" disabled={pendente}>{pendente ? "Salvando…" : "Salvar serviço"}</Botao>
        <BotaoLink href="/painel/manutencao/servicos" variante="fantasma">Cancelar</BotaoLink>
      </div>
    </form>
  );
}
