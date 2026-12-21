"use client";

import { useState } from "react";
import { useAcao } from "@/ui/usar-acao";
import { Botao } from "@/ui/components/botao";
import { AreaTexto, Campo, Selecao } from "@/ui/components/campo";
import { Aviso } from "@/ui/components/aviso";
import type { EstadoForm } from "@/core/acoes";
import { ROTULO_FUNCAO, ROTULO_MARCO, ROTULO_SITUACAO_MARCO } from "@/modules/contratos/rotulos";
import { andamentoMarcoAcao, criarMarcoAcao, designarAcao } from "../acoes";

function Retorno({ estado }: { estado: EstadoForm }) {
  if (estado.erros && Object.keys(estado.erros).length) return <Aviso tipo="erro">Corrija os campos marcados.</Aviso>;
  if (estado.ok && estado.mensagem) return <Aviso tipo="sucesso">{estado.mensagem}</Aviso>;
  return null;
}

export function FormularioDesignar({ contratoId, servidores }: { contratoId: string; servidores: { id: string; nome: string; detalhe: string }[] }) {
  const [estado, acao, pendente] = useAcao<EstadoForm>(designarAcao, {});
  const e = estado.erros ?? {};
  return (
    <form onSubmit={acao} className="flex flex-col gap-4" noValidate>
      <Retorno estado={estado} />
      <input type="hidden" name="contratoId" value={contratoId} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Selecao rotulo="Servidor" name="servidorId" defaultValue="" erro={e.servidorId}>
          <option value="">Escolha…</option>
          {servidores.map((s) => (
            <option key={s.id} value={s.id}>
              {s.nome}
              {s.detalhe ? ` – ${s.detalhe}` : ""}
            </option>
          ))}
        </Selecao>
        <Selecao rotulo="Função" name="funcao" defaultValue="" erro={e.funcao}>
          <option value="">Escolha…</option>
          {Object.entries(ROTULO_FUNCAO).map(([v, r]) => (
            <option key={v} value={v}>
              {r}
            </option>
          ))}
        </Selecao>
        <Campo rotulo="Portaria de designação" name="portaria" opcional placeholder="Ex.: Portaria nº 123/2025" />
        <Campo rotulo="Desde" name="desde" type="date" opcional erro={e.desde} />
      </div>
      <label className="flex min-h-11 items-center gap-3">
        <input type="checkbox" name="substituto" value="sim" className="size-5 accent-[var(--primaria)]" />
        É substituto (atua nas ausências do titular)
      </label>
      <div>
        <Botao type="submit" disabled={pendente}>
          {pendente ? "Salvando…" : "Designar"}
        </Botao>
      </div>
    </form>
  );
}

export function FormularioNovoMarco({ contratoId }: { contratoId: string }) {
  const [estado, acao, pendente] = useAcao<EstadoForm>(criarMarcoAcao, {});
  const e = estado.erros ?? {};
  return (
    <form onSubmit={acao} className="flex flex-col gap-4" noValidate>
      <Retorno estado={estado} />
      <input type="hidden" name="contratoId" value={contratoId} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Selecao rotulo="Tipo" name="tipo" defaultValue="" erro={e.tipo}>
          <option value="">Escolha…</option>
          {Object.entries(ROTULO_MARCO).map(([v, r]) => (
            <option key={v} value={v}>
              {r}
            </option>
          ))}
        </Selecao>
        <Campo rotulo="Data" name="dataPrevista" type="date" erro={e.dataPrevista} />
        <Campo rotulo="Descrição" name="titulo" opcional placeholder="Ex.: 2º Termo Aditivo" />
        <Campo rotulo="Documento ou processo" name="documento" opcional placeholder="SEI 0000000" />
      </div>
      <AreaTexto rotulo="Observações" name="observacoes" opcional rows={2} />
      <div>
        <Botao type="submit" disabled={pendente}>
          {pendente ? "Salvando…" : "Registrar prazo"}
        </Botao>
      </div>
    </form>
  );
}

export function FormularioAndamento({ id, tipo, situacao }: { id: string; tipo: string; situacao: string }) {
  const [estado, acao, pendente] = useAcao<EstadoForm>(andamentoMarcoAcao, {});
  const [nova, setNova] = useState(situacao);
  const e = estado.erros ?? {};
  const concluir = nova === "CONCLUIDO";
  return (
    <form onSubmit={acao} className="mt-3 flex flex-col gap-4 border-t border-borda pt-4" noValidate>
      <Retorno estado={estado} />
      <input type="hidden" name="id" value={id} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Selecao rotulo="Situação" name="situacao" value={nova} onChange={(ev) => setNova(ev.target.value)} erro={e.situacao}>
          {Object.entries(ROTULO_SITUACAO_MARCO).map(([v, r]) => (
            <option key={v} value={v}>
              {r}
            </option>
          ))}
        </Selecao>
        <Campo rotulo="Documento ou processo" name="documento" opcional placeholder="Termo aditivo, apostila ou nº SEI" />
        {concluir && tipo === "PRORROGACAO" && (
          <Campo rotulo="Nova data de fim da vigência" name="novaVigenciaFim" type="date" erro={e.novaVigenciaFim} ajuda="O fim da vigência do contrato será atualizado." />
        )}
        {concluir && (tipo === "REPACTUACAO" || tipo === "REAJUSTE") && (
          <>
            <Campo rotulo="Percentual concedido" name="percentual" inputMode="decimal" opcional erro={e.percentual} placeholder="Ex.: 4,62" />
            <Campo
              rotulo="Novo valor mensal"
              name="novoValorMensal"
              inputMode="decimal"
              opcional
              erro={e.novoValorMensal}
              placeholder="R$ 0,00"
              ajuda="Se informado, atualiza o valor mensal do contrato."
            />
          </>
        )}
      </div>
      <AreaTexto rotulo="Observações" name="observacoes" opcional rows={2} />
      <div>
        <Botao type="submit" disabled={pendente}>
          {pendente ? "Salvando…" : "Salvar andamento"}
        </Botao>
      </div>
    </form>
  );
}
