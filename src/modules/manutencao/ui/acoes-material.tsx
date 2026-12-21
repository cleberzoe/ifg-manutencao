"use client";

import { useAcao } from "@/ui/usar-acao";
import { useState } from "react";
import type { EstadoForm } from "@/core/acoes";
import type { StatusSolicitacao } from "@/generated/prisma/enums";
import { Aviso } from "@/ui/components/aviso";
import { Botao } from "@/ui/components/botao";
import { comentarSolicitacaoAcao, mudarSolicitacaoAcao } from "../acoes-materiais";

const ROTULO_ACAO: Record<StatusSolicitacao, string> = {
  RASCUNHO: "Retirar (voltar a rascunho)",
  ENVIADA: "Enviar para a GEAD",
  EM_ANALISE: "Iniciar análise",
  APROVADA: "Aprovar",
  RECUSADA: "Recusar",
  ATENDIDA: "Marcar como atendida",
};

export function AcoesMaterial({ id, version, proximos }: { id: string; version: number; proximos: StatusSolicitacao[] }) {
  const [estado, acao, pendente] = useAcao<EstadoForm>(mudarSolicitacaoAcao, {});
  const [estC, acaoC, pendC] = useAcao<EstadoForm>(comentarSolicitacaoAcao, {});
  const [para, setPara] = useState<StatusSolicitacao | null>(null);
  return (
    <div className="flex flex-col gap-4">
      {proximos.length > 0 && (
        <section className="rounded-lg border border-borda bg-superficie p-4">
          <h2 className="mb-3 font-semibold">Próximo passo</h2>
          <form onSubmit={acao} className="flex flex-col gap-3">
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="version" value={version} />
            {estado.erro && <Aviso tipo="erro">{estado.erro}</Aviso>}
            {estado.ok && <Aviso tipo="sucesso">{estado.mensagem}</Aviso>}
            <div className="flex flex-wrap gap-2">
              {proximos.map((s) => (
                <label key={s} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-md border border-borda-controle px-3 has-checked:border-primaria has-checked:bg-primaria-sutil">
                  <input type="radio" name="para" value={s} onChange={() => setPara(s)} className="accent-[var(--primaria)]" />
                  {ROTULO_ACAO[s]}
                </label>
              ))}
            </div>
            <label className="flex flex-col gap-1 text-sm font-semibold">
              {para === "RECUSADA" ? "Motivo da recusa (obrigatório)" : "Comentário (opcional)"}
              <textarea name="comentario" rows={2} required={para === "RECUSADA"} className="rounded-md border border-borda-controle bg-superficie px-3 py-2" />
            </label>
            <Botao type="submit" disabled={pendente || !para} className="self-start">Confirmar</Botao>
          </form>
        </section>
      )}
      <section className="rounded-lg border border-borda bg-superficie p-4">
        <h2 className="mb-3 font-semibold">Comentar</h2>
        <form onSubmit={acaoC} className="flex flex-col gap-3" key={estC.ok ? Date.now() : "c"}>
          <input type="hidden" name="id" value={id} />
          {estC.erro && <Aviso tipo="erro">{estC.erro}</Aviso>}
          <label htmlFor="coment" className="sr-only">Comentário</label>
          <textarea id="coment" name="comentario" rows={2} className="rounded-md border border-borda-controle bg-superficie px-3 py-2" />
          <Botao type="submit" variante="secundario" disabled={pendC} className="self-start">Enviar comentário</Botao>
        </form>
      </section>
    </div>
  );
}
