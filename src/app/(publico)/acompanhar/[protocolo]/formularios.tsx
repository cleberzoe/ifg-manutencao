"use client";

import { useAcao } from "@/ui/usar-acao";
import { useState } from "react";
import { Star } from "lucide-react";
import type { EstadoForm } from "@/core/acoes";
import { cn } from "@/core/util";
import { Aviso } from "@/ui/components/aviso";
import { Botao } from "@/ui/components/botao";
import { avaliarAcao, reabrirAcao } from "./acoes";

const NOTAS = ["Muito ruim", "Ruim", "Regular", "Bom", "Excelente"];

export function FormularioAvaliacao({ protocolo, chave }: { protocolo: string; chave: string }) {
  const [estado, acao, pendente] = useAcao<EstadoForm>(avaliarAcao, {});
  const [nota, setNota] = useState(0);
  if (estado.ok) return <Aviso tipo="sucesso">{estado.mensagem}</Aviso>;
  return (
    <form onSubmit={acao} className="flex flex-col gap-3">
      <input type="hidden" name="protocolo" value={protocolo} />
      <input type="hidden" name="chave" value={chave} />
      {estado.erro && <Aviso tipo="erro">{estado.erro}</Aviso>}
      <fieldset>
        <legend className="mb-2 font-semibold">Como foi o atendimento?</legend>
        <div className="flex gap-1">
          {NOTAS.map((rotulo, i) => (
            <label key={rotulo} className="cursor-pointer">
              <input type="radio" name="nota" value={i + 1} className="peer sr-only" onChange={() => setNota(i + 1)} required />
              <span className="flex size-12 items-center justify-center rounded-md peer-focus-visible:outline-3 peer-focus-visible:outline-foco">
                <Star aria-hidden className={cn("size-9", i < nota ? "fill-[#f5b301] text-[#a87800]" : "text-cinza-400")} />
              </span>
              <span className="sr-only">
                {i + 1} estrela{i ? "s" : ""}: {rotulo}
              </span>
            </label>
          ))}
        </div>
        <p className="mt-1 h-5 text-sm text-texto-suave" aria-live="polite">
          {nota ? NOTAS[nota - 1] : ""}
        </p>
      </fieldset>
      <label htmlFor="comentario" className="font-semibold">
        Comentário <span className="font-normal text-texto-suave">(opcional)</span>
      </label>
      <textarea id="comentario" name="comentario" rows={2} maxLength={500} className="rounded-md border border-borda-controle bg-superficie px-3 py-2" />
      <Botao type="submit" disabled={pendente || !nota} className="self-start">
        Enviar avaliação
      </Botao>
    </form>
  );
}

export function FormularioReabrir({ protocolo, chave }: { protocolo: string; chave: string }) {
  const [estado, acao, pendente] = useAcao<EstadoForm>(reabrirAcao, {});
  if (estado.ok) return <Aviso tipo="sucesso">{estado.mensagem}</Aviso>;
  return (
    <details className="rounded-lg border border-borda">
      <summary className="flex min-h-12 cursor-pointer items-center px-4 font-semibold">O problema não foi resolvido?</summary>
      <form onSubmit={acao} className="flex flex-col gap-3 border-t border-borda p-4">
        <input type="hidden" name="protocolo" value={protocolo} />
        <input type="hidden" name="chave" value={chave} />
        {estado.erro && <Aviso tipo="erro">{estado.erro}</Aviso>}
        <label htmlFor="motivo" className="font-semibold">
          Conte o que ainda está errado
        </label>
        <textarea id="motivo" name="motivo" rows={3} required minLength={5} maxLength={500} className="rounded-md border border-borda-controle bg-superficie px-3 py-2" />
        <Botao type="submit" variante="secundario" disabled={pendente} className="self-start">
          Reabrir aviso
        </Botao>
      </form>
    </details>
  );
}
