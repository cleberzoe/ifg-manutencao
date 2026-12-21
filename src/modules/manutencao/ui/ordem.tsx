"use client";

import { useAcao } from "@/ui/usar-acao";
import { useOptimistic, useTransition } from "react";
import type { EstadoForm } from "@/core/acoes";
import { Aviso } from "@/ui/components/aviso";
import { Botao } from "@/ui/components/botao";
import { marcarItemAcao, mudarOrdemAcao } from "../acoes-agenda";

export function ChecklistOrdem({ itens, pode }: { itens: { id: string; texto: string; feito: boolean; quem: string | null }[]; pode: boolean }) {
  const [lista, marcar] = useOptimistic(itens, (l, { id, feito }: { id: string; feito: boolean }) => l.map((i) => (i.id === id ? { ...i, feito } : i)));
  const [, iniciar] = useTransition();
  const feitos = lista.filter((i) => i.feito).length;
  if (!lista.length) return <p className="text-texto-suave">Este serviço não tem checklist.</p>;
  return (
    <div>
      <p className="mb-2 text-sm text-texto-suave" aria-live="polite">
        {feitos} de {lista.length} itens feitos
      </p>
      <div className="mb-3 h-2 overflow-hidden rounded-full bg-neutro-sutil" aria-hidden>
        <div className="h-full bg-primaria transition-all" style={{ width: `${(feitos / lista.length) * 100}%` }} />
      </div>
      <ul className="flex flex-col">
        {lista.map((i) => (
          <li key={i.id}>
            <label className="flex min-h-12 cursor-pointer items-center gap-3 border-b border-borda py-2">
              <input
                type="checkbox"
                checked={i.feito}
                disabled={!pode}
                onChange={(e) => iniciar(async () => { marcar({ id: i.id, feito: e.target.checked }); await marcarItemAcao(i.id, e.target.checked); })}
                className="size-6 accent-[var(--primaria)]"
              />
              <span className={i.feito ? "text-texto-suave line-through" : ""}>{i.texto}</span>
              {i.feito && i.quem && <span className="ml-auto text-xs text-texto-suave">{i.quem}</span>}
            </label>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function FormularioOrdem({ id, version, status, podeGerenciar, previstaPara }: { id: string; version: number; status: string; podeGerenciar: boolean; previstaPara: string }) {
  const [estado, acao, pendente] = useAcao<EstadoForm>(mudarOrdemAcao, {});
  return (
    <form onSubmit={acao} className="flex flex-col gap-3">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="version" value={version} />
      {estado.erro && <Aviso tipo="erro">{estado.erro}</Aviso>}
      {estado.ok && <Aviso tipo="sucesso">{estado.mensagem}</Aviso>}
      <label className="flex flex-col gap-1 text-sm font-semibold">
        Situação
        <select name="status" defaultValue={status} key={status} className="min-h-11 rounded-md border border-borda-controle bg-superficie px-2">
          <option value="PREVISTA">Prevista</option>
          <option value="EM_EXECUCAO">Em execução</option>
          <option value="CONCLUIDA">Concluída</option>
          {podeGerenciar && <option value="CANCELADA">Cancelada</option>}
        </select>
      </label>
      {podeGerenciar && (
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Remarcar para
          <input type="datetime-local" name="previstaPara" defaultValue={previstaPara} className="min-h-11 rounded-md border border-borda-controle bg-superficie px-2" />
        </label>
      )}
      <label className="flex flex-col gap-1 text-sm font-semibold">
        Observação
        <textarea name="observacao" rows={3} className="rounded-md border border-borda-controle bg-superficie px-3 py-2" />
      </label>
      <Botao type="submit" disabled={pendente} className="self-start">Salvar</Botao>
    </form>
  );
}
