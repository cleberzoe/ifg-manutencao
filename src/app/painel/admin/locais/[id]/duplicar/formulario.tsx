"use client";

import { useAcao } from "@/ui/usar-acao";
import { Botao, BotaoLink } from "@/ui/components/botao";
import { Campo } from "@/ui/components/campo";
import { Aviso } from "@/ui/components/aviso";
import type { EstadoForm } from "@/core/acoes";
import { duplicarLocalAcao } from "../../acoes";

export function FormularioDuplicar({
  origemId,
  nome,
  codigo,
  qtdDentro,
  exemplos,
}: {
  origemId: string;
  nome: string;
  codigo: string;
  qtdDentro: number;
  exemplos: string[];
}) {
  const [estado, acao, pendente] = useAcao<EstadoForm>(duplicarLocalAcao, {});
  const e = estado.erros ?? {};
  return (
    <form onSubmit={acao} className="flex max-w-2xl flex-col gap-5">
      {Object.keys(e).length > 0 && <Aviso tipo="erro">Corrija os campos marcados abaixo.</Aviso>}
      <input type="hidden" name="origemId" value={origemId} />
      <Campo rotulo="Nome da cópia" name="nome" defaultValue={nome} erro={e.nome} />
      <Campo
        rotulo="Código curto da cópia"
        name="codigo"
        defaultValue={codigo}
        erro={e.codigo}
        ajuda="Precisa ser diferente de todos os outros, porque vai no QR code da placa."
        className="uppercase"
        maxLength={20}
      />
      {qtdDentro > 0 && (
        <div className="flex flex-col gap-1">
          <label className="flex min-h-11 items-center gap-3 font-semibold">
            <input type="checkbox" name="incluirDentro" value="sim" defaultChecked className="size-5 accent-[var(--primaria)]" />
            Copiar também os {qtdDentro === 1 ? "1 local" : `${qtdDentro} locais`} que ficam dentro
          </label>
          <p className="text-sm text-texto-suave">
            Eles ganham códigos novos com o começo do código da cópia
            {exemplos.length > 0 && (
              <>
                , por exemplo{" "}
                {exemplos.map((x, i) => (
                  <span key={x}>
                    {i > 0 && " e "}
                    <span className="whitespace-nowrap">{x}</span>
                  </span>
                ))}
              </>
            )}. Você pode mudar cada um depois em Editar.
          </p>
        </div>
      )}
      <div className="flex gap-3">
        <Botao type="submit" disabled={pendente}>
          {pendente ? "Duplicando…" : "Duplicar local"}
        </Botao>
        <BotaoLink href="/painel/admin/locais" variante="fantasma">
          Cancelar
        </BotaoLink>
      </div>
    </form>
  );
}
