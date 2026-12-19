"use client";

import { useAcao } from "@/ui/usar-acao";
import { useState } from "react";
import { Botao, BotaoLink } from "@/ui/components/botao";
import { AreaTexto, Campo, Selecao } from "@/ui/components/campo";
import { Aviso } from "@/ui/components/aviso";
import type { EstadoForm } from "@/core/acoes";
import { salvarLocalAcao } from "./acoes";

export interface DadosFormLocal {
  id?: string;
  nome: string;
  codigo: string;
  tipo: string;
  paiId: string;
  descricao: string;
  responsavelId: string;
  ordem: number;
  ativo: boolean;
}

export function FormularioLocal({
  inicial,
  opcoesPai,
  responsaveis,
}: {
  inicial: DadosFormLocal;
  opcoesPai: { id: string; rotulo: string; tipo: string }[];
  responsaveis: { id: string; nome: string }[];
}) {
  const [estado, acao, pendente] = useAcao<EstadoForm>(salvarLocalAcao, {});
  const [tipo, setTipo] = useState(inicial.tipo);
  const e = estado.erros ?? {};
  return (
    <form onSubmit={acao} className="flex max-w-2xl flex-col gap-5">
      {Object.keys(e).length > 0 && <Aviso tipo="erro">Corrija os campos marcados abaixo.</Aviso>}
      {inicial.id && <input type="hidden" name="id" value={inicial.id} />}
      <Selecao rotulo="Tipo" name="tipo" value={tipo} onChange={(ev) => setTipo(ev.target.value)} erro={e.tipo}>
        <option value="BLOCO">Bloco</option>
        <option value="PAVIMENTO">Pavimento</option>
        <option value="AMBIENTE">Ambiente (sala, laboratório, banheiro…)</option>
        <option value="AREA_EXTERNA">Área externa (estacionamento, quadra…)</option>
      </Selecao>
      <Campo rotulo="Nome" name="nome" defaultValue={inicial.nome} erro={e.nome} placeholder="Ex.: Laboratório de Informática 2" />
      <Campo
        rotulo="Código curto"
        name="codigo"
        defaultValue={inicial.codigo}
        erro={e.codigo}
        ajuda="Aparece na placa e no endereço do QR code. Ex.: B-T-LAB2 (Bloco B, Térreo, Laboratório 2)."
        className="uppercase"
        maxLength={20}
      />
      {tipo !== "BLOCO" && (
        <Selecao rotulo="Fica em" name="paiId" defaultValue={inicial.paiId} erro={e.paiId} opcional={tipo === "AREA_EXTERNA"}>
          <option value="">{tipo === "AREA_EXTERNA" ? "Área do câmpus (fora dos blocos)" : "Escolha…"}</option>
          {opcoesPai.map((o) => (
            <option key={o.id} value={o.id}>
              {o.rotulo}
            </option>
          ))}
        </Selecao>
      )}
      <Selecao rotulo="Responsável" name="responsavelId" defaultValue={inicial.responsavelId} opcional>
        <option value="">Sem responsável</option>
        {responsaveis.map((r) => (
          <option key={r.id} value={r.id}>
            {r.nome}
          </option>
        ))}
      </Selecao>
      <AreaTexto rotulo="Observações" name="descricao" defaultValue={inicial.descricao} opcional rows={3} />
      <Campo rotulo="Ordem na lista" name="ordem" type="number" defaultValue={inicial.ordem} className="max-w-32" opcional />
      <Selecao rotulo="Situação" name="ativo" defaultValue={inicial.ativo ? "sim" : "nao"}>
        <option value="sim">Ativo (aparece no formulário público)</option>
        <option value="nao">Desativado</option>
      </Selecao>
      <div className="flex gap-3">
        <Botao type="submit" disabled={pendente}>
          {pendente ? "Salvando…" : "Salvar local"}
        </Botao>
        <BotaoLink href="/painel/admin/locais" variante="fantasma">
          Cancelar
        </BotaoLink>
      </div>
    </form>
  );
}
