"use client";

import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import type { StatusChamado } from "@/generated/prisma/enums";
import { cn } from "@/core/util";
import { Aviso } from "@/ui/components/aviso";
import { IconeNome } from "@/ui/icones";
import { moverNoQuadro } from "../acoes";
import { ROTULO_STATUS } from "../regras";
import { IconeStatus, SeloPrazo, SeloPrioridade } from "./status";
import type { LinhaChamado } from "./lista-chamados";

export type CartaoQuadro = LinhaChamado & { version: number; destinos: StatusChamado[] };

const COLUNAS: StatusChamado[] = ["RECEBIDO", "EM_TRIAGEM", "AGENDADO", "EM_EXECUCAO", "AGUARDANDO", "CONCLUIDO"];

/** Quadro kanban por status, com arrastar e soltar e alternativa por teclado. */
export function Quadro({ cartoes }: { cartoes: CartaoQuadro[] }) {
  const [otimista, mover] = useOptimistic(cartoes, (atual, { id, para }: { id: string; para: StatusChamado }) =>
    atual.map((c) => (c.id === id ? { ...c, status: para } : c)),
  );
  const [, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const [arrastando, setArrastando] = useState<string | null>(null);
  const [alvo, setAlvo] = useState<StatusChamado | null>(null);

  function moverPara(c: CartaoQuadro, para: StatusChamado) {
    if (c.status === para) return;
    if (!c.destinos.includes(para)) {
      setErro(`Não é possível mover ${c.protocolo} de “${ROTULO_STATUS[c.status]}” para “${ROTULO_STATUS[para]}” por aqui. Abra o chamado.`);
      return;
    }
    setErro(null);
    iniciar(async () => {
      mover({ id: c.id, para });
      const r = await moverNoQuadro(c.id, c.version, para);
      if (r.erro) setErro(`${c.protocolo}: ${r.erro}`);
    });
  }

  return (
    <>
      {erro && <Aviso tipo="erro" className="mb-3">{erro}</Aviso>}
      <p className="mb-3 text-sm text-texto-suave">Arraste os cartões entre as colunas ou use “Mover para” em cada cartão. Agendar, recusar e marcar como duplicado são feitos dentro do chamado.</p>
      <div className="flex gap-3 overflow-x-auto pb-4">
        {COLUNAS.map((col) => {
          const lista = otimista.filter((c) => c.status === col);
          return (
            <section
              key={col}
              aria-labelledby={`col-${col}`}
              onDragOver={(e) => {
                e.preventDefault();
                setAlvo(col);
              }}
              onDragLeave={() => setAlvo(null)}
              onDrop={(e) => {
                e.preventDefault();
                setAlvo(null);
                const c = otimista.find((x) => x.id === arrastando);
                if (c) moverPara(c, col);
              }}
              className={cn("flex w-72 shrink-0 flex-col rounded-lg border-2 bg-bg-sutil", alvo === col ? "border-primaria" : "border-transparent")}
            >
              <h2 id={`col-${col}`} className="flex items-center gap-2 px-3 py-2 font-bold">
                <IconeStatus status={col} className="size-5" />
                {ROTULO_STATUS[col]}
                <span className="ml-auto rounded-full bg-superficie px-2 text-sm tabular-nums">{lista.length}</span>
              </h2>
              <ul className="flex min-h-24 flex-col gap-2 p-2">
                {lista.map((c) => (
                  <li
                    key={c.id}
                    draggable
                    onDragStart={() => setArrastando(c.id)}
                    onDragEnd={() => setArrastando(null)}
                    className={cn(
                      "cursor-grab rounded-md border bg-superficie p-3 shadow-sm",
                      c.situacao === "vencido" ? "border-borda border-l-4 border-l-vermelho-700" : c.situacao === "vencendo" ? "border-borda border-l-4 border-l-alerta-600" : "border-borda",
                      arrastando === c.id && "opacity-50",
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <Link href={`/painel/manutencao/chamados/${c.id}`} className="font-semibold tabular-nums">{c.protocolo}</Link>
                      <SeloPrioridade prioridade={c.prioridade} />
                    </div>
                    <p className="mt-1 flex items-center gap-1 text-sm">
                      <IconeNome nome={c.categoria.icone} aria-hidden className="size-4" /> {c.categoria.nome} · {c.local}
                    </p>
                    {c.descricao && <p className="mt-1 line-clamp-2 text-sm text-texto-suave">{c.descricao}</p>}
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs text-texto-suave">{c.responsavel ?? "Sem responsável"}</span>
                      <SeloPrazo situacao={c.situacao} />
                    </div>
                    {c.destinos.filter((d) => COLUNAS.includes(d)).length > 0 && (
                      <label className="mt-2 flex items-center gap-2 text-xs">
                        <span className="sr-only">Mover {c.protocolo} para</span>
                        <select
                          value=""
                          onChange={(e) => moverPara(c, e.target.value as StatusChamado)}
                          className="min-h-11 w-full rounded border border-borda bg-superficie px-2 text-sm"
                        >
                          <option value="">Mover para…</option>
                          {c.destinos.filter((d) => COLUNAS.includes(d)).map((d) => (
                            <option key={d} value={d}>{ROTULO_STATUS[d]}</option>
                          ))}
                        </select>
                      </label>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </>
  );
}

