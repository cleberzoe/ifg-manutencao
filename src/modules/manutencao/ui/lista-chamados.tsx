"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Inbox, Megaphone } from "lucide-react";
import type { Prioridade, StatusChamado } from "@/generated/prisma/enums";
import { Aviso } from "@/ui/components/aviso";
import { EstadoVazio } from "@/ui/components/vazio";
import { IconeNome } from "@/ui/icones";
import { acaoEmMassaAcao, type EstadoChamado } from "../acoes";
import { ROTULO_STATUS, STATUS, type SituacaoPrazo } from "../regras";
import { SeloPrazo, SeloPrioridade, SeloStatus } from "./status";

export interface LinhaChamado {
  id: string;
  protocolo: string;
  status: StatusChamado;
  prioridade: Prioridade;
  situacao: SituacaoPrazo;
  categoria: { nome: string; icone: string };
  local: string;
  descricao: string | null;
  responsavel: string | null;
  criadoEm: string;
  reforcos: number;
  urgente: boolean;
}

export function ListaChamados({ linhas, podeMassa, tecnicos }: { linhas: LinhaChamado[]; podeMassa: boolean; tecnicos: { id: string; nome: string }[] }) {
  const [marcados, setMarcados] = useState<Set<string>>(new Set());
  const [estado, acao, pendente] = useActionState<EstadoChamado, FormData>(acaoEmMassaAcao, {});
  const [tipoAcao, setTipoAcao] = useState("status");
  const alternar = (id: string) => setMarcados((s) => (s.has(id) ? (s.delete(id), new Set(s)) : new Set(s).add(id)));
  const todos = linhas.length > 0 && marcados.size === linhas.length;

  if (!linhas.length)
    return (
      <EstadoVazio icone={Inbox} titulo="Nenhum chamado com estes filtros">
        Tente outro filtro ou veja todos os chamados abertos.
      </EstadoVazio>
    );

  return (
    <form action={acao}>
      {estado.erro && <Aviso tipo="erro" className="mb-3">{estado.erro}</Aviso>}
      {estado.ok && estado.mensagem && <Aviso tipo="sucesso" className="mb-3">{estado.mensagem}</Aviso>}
      {podeMassa && marcados.size > 0 && (
        <div className="sticky top-[66px] z-10 mb-3 flex flex-wrap items-center gap-3 rounded-lg border border-primaria bg-superficie p-3">
          <span className="font-semibold">{marcados.size} marcado(s)</span>
          {[...marcados].map((id) => (
            <input key={id} type="hidden" name="ids" value={id} />
          ))}
          <label htmlFor="acao-massa" className="sr-only">Ação</label>
          <select id="acao-massa" name="acao" value={tipoAcao} onChange={(e) => setTipoAcao(e.target.value)} className="min-h-11 rounded-md border border-borda-controle bg-superficie px-2">
            <option value="status">Mudar status para</option>
            <option value="atribuir">Atribuir a</option>
          </select>
          {tipoAcao === "status" ? (
            <select name="para" aria-label="Novo status" className="min-h-11 rounded-md border border-borda-controle bg-superficie px-2">
              {STATUS.filter((s) => !["RECUSADO", "DUPLICADO", "AGENDADO"].includes(s)).map((s) => (
                <option key={s} value={s}>{ROTULO_STATUS[s]}</option>
              ))}
            </select>
          ) : (
            <select name="usuarioId" aria-label="Técnico" className="min-h-11 rounded-md border border-borda-controle bg-superficie px-2">
              {tecnicos.map((t) => (
                <option key={t.id} value={t.id}>{t.nome}</option>
              ))}
            </select>
          )}
          <button type="submit" disabled={pendente} className="min-h-11 rounded-md bg-primaria px-4 font-semibold text-primaria-texto">
            {pendente ? "Aplicando…" : "Aplicar"}
          </button>
          <button type="button" onClick={() => setMarcados(new Set())} className="min-h-11 px-2 text-sm underline">Desmarcar</button>
        </div>
      )}
      <div className="overflow-x-auto rounded-lg border border-borda bg-superficie">
        <table className="w-full text-left">
          <caption className="sr-only">Chamados</caption>
          <thead className="border-b border-borda bg-bg-sutil text-sm">
            <tr>
              {podeMassa && (
                <th scope="col" className="w-12 px-3">
                  <input type="checkbox" aria-label="Marcar todos" checked={todos} onChange={() => setMarcados(todos ? new Set() : new Set(linhas.map((l) => l.id)))} className="size-5 accent-[var(--primaria)]" />
                </th>
              )}
              <th scope="col" className="px-3 py-3">Chamado</th>
              <th scope="col" className="px-3 py-3">Local</th>
              <th scope="col" className="px-3 py-3">Status</th>
              <th scope="col" className="px-3 py-3">Prioridade</th>
              <th scope="col" className="px-3 py-3">Responsável</th>
            </tr>
          </thead>
          <tbody>
            {linhas.map((l) => (
              <tr key={l.id} className="border-b border-borda align-top last:border-0">
                {podeMassa && (
                  <td className="px-3 py-3">
                    <input type="checkbox" aria-label={`Marcar ${l.protocolo}`} checked={marcados.has(l.id)} onChange={() => alternar(l.id)} className="size-5 accent-[var(--primaria)]" />
                  </td>
                )}
                <td className="max-w-md px-3 py-3">
                  <Link href={`/painel/manutencao/chamados/${l.id}`} className="font-semibold tabular-nums">{l.protocolo}</Link>
                  <span className="ml-2 inline-flex items-center gap-1 text-sm text-texto-suave">
                    <IconeNome nome={l.categoria.icone} aria-hidden className="size-4" /> {l.categoria.nome}
                  </span>
                  {l.descricao && <p className="line-clamp-2 text-sm">{l.descricao}</p>}
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-texto-suave">
                    <span>{new Date(l.criadoEm).toLocaleDateString("pt-BR")}</span>
                    {l.reforcos > 0 && (
                      <span className="inline-flex items-center gap-1"><Megaphone aria-hidden className="size-3.5" /> +{l.reforcos} confirmações</span>
                    )}
                    <SeloPrazo situacao={l.situacao} />
                  </div>
                </td>
                <td className="px-3 py-3 text-sm">{l.local}</td>
                <td className="px-3 py-3"><SeloStatus status={l.status} /></td>
                <td className="px-3 py-3"><SeloPrioridade prioridade={l.prioridade} /></td>
                <td className="px-3 py-3 text-sm">{l.responsavel ?? <span className="text-texto-suave">Ninguém</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </form>
  );
}
