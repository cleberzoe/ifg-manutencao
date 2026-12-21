"use client";

import { useState, type ReactNode } from "react";
import { useAcao } from "@/ui/usar-acao";
import { Botao, BotaoLink } from "@/ui/components/botao";
import { AreaTexto, Campo, Selecao } from "@/ui/components/campo";
import { Aviso } from "@/ui/components/aviso";
import type { EstadoForm } from "@/core/acoes";
import { ROTULO_SITUACAO, ROTULO_TIPO } from "@/modules/contratos/rotulos";
import { ROTULO_TIPO_LISTA } from "@/modules/contratos/fiscalizacao/rotulos";
import { salvarContratoAcao } from "./acoes";

export interface DadosFormContrato {
  id?: string;
  numero: string;
  tipo: string;
  objeto: string;
  fornecedorId: string;
  processo: string;
  valorGlobal: string;
  valorMensal: string;
  assinadoEm: string;
  vigenciaInicio: string;
  vigenciaFim: string;
  prorrogavel: boolean;
  vigenciaMaxima: string;
  dataBase: string;
  indiceReajuste: string;
  situacao: string;
  tipoLista: string;
  prazoPagamentoDias: string;
  observacoes: string;
}

function Grupo({ titulo, descricao, children }: { titulo: string; descricao?: string; children: ReactNode }) {
  return (
    <fieldset className="grid gap-5 border-t border-borda pt-6 sm:grid-cols-2">
      <legend className="float-left mb-1 w-full text-lg font-semibold tracking-tight sm:col-span-2">
        {titulo}
        {descricao && <span className="mt-1 block text-sm font-normal text-texto-suave">{descricao}</span>}
      </legend>
      {children}
    </fieldset>
  );
}

export function FormularioContrato({ inicial, fornecedores }: { inicial: DadosFormContrato; fornecedores: { id: string; nome: string }[] }) {
  const [estado, acao, pendente] = useAcao<EstadoForm>(salvarContratoAcao, {});
  const [tipo, setTipo] = useState(inicial.tipo);
  const [prorrogavel, setProrrogavel] = useState(inicial.prorrogavel);
  const e = estado.erros ?? {};
  const repactua = tipo === "SERVICO_DEDICACAO_EXCLUSIVA";
  return (
    <form onSubmit={acao} className="flex max-w-3xl flex-col gap-8" noValidate>
      {Object.keys(e).length > 0 && <Aviso tipo="erro">Corrija os campos marcados abaixo.</Aviso>}
      {inicial.id && <input type="hidden" name="id" value={inicial.id} />}

      <Grupo titulo="Identificação">
        <Campo rotulo="Número do contrato" name="numero" defaultValue={inicial.numero} erro={e.numero} placeholder="Ex.: 12/2025" />
        <Campo rotulo="Processo SEI" name="processo" defaultValue={inicial.processo} erro={e.processo} opcional placeholder="Ex.: 23000.000000/2025-00" />
        <div className="sm:col-span-2">
          <Selecao rotulo="Tipo do contrato" name="tipo" value={tipo} onChange={(ev) => setTipo(ev.target.value)} erro={e.tipo}>
            <option value="">Escolha…</option>
            {Object.entries(ROTULO_TIPO).map(([v, r]) => (
              <option key={v} value={v}>
                {r}
              </option>
            ))}
          </Selecao>
        </div>
        <div className="sm:col-span-2">
          <AreaTexto rotulo="Objeto" name="objeto" defaultValue={inicial.objeto} erro={e.objeto} rows={3} placeholder="Ex.: Prestação de serviços continuados de limpeza e conservação" />
        </div>
        <div className="sm:col-span-2">
          <Selecao
            rotulo="Empresa contratada"
            name="fornecedorId"
            defaultValue={inicial.fornecedorId}
            erro={e.fornecedorId}
            opcional
            ajuda={
              <>
                Não está na lista? Cadastre em <a href="/painel/admin/fornecedores/novo">Fornecedores</a>.
              </>
            }
          >
            <option value="">Não informada</option>
            {fornecedores.map((f) => (
              <option key={f.id} value={f.id}>
                {f.nome}
              </option>
            ))}
          </Selecao>
        </div>
        {inicial.id && (
          <Selecao rotulo="Situação" name="situacao" defaultValue={inicial.situacao} erro={e.situacao}>
            {Object.entries(ROTULO_SITUACAO).map(([v, r]) => (
              <option key={v} value={v}>
                {r}
              </option>
            ))}
          </Selecao>
        )}
      </Grupo>

      <Grupo titulo="Vigência">
        <Campo rotulo="Assinado em" name="assinadoEm" type="date" defaultValue={inicial.assinadoEm} erro={e.assinadoEm} opcional />
        <div className="hidden sm:block" />
        <Campo rotulo="Início da vigência" name="vigenciaInicio" type="date" defaultValue={inicial.vigenciaInicio} erro={e.vigenciaInicio} />
        <Campo rotulo="Fim da vigência" name="vigenciaFim" type="date" defaultValue={inicial.vigenciaFim} erro={e.vigenciaFim} />
        <Selecao rotulo="Pode ser prorrogado?" name="prorrogavel" value={prorrogavel ? "sim" : "nao"} onChange={(ev) => setProrrogavel(ev.target.value === "sim")}>
          <option value="sim">Sim</option>
          <option value="nao">Não</option>
        </Selecao>
        {prorrogavel && (
          <Campo
            rotulo="Limite das prorrogações"
            name="vigenciaMaxima"
            type="date"
            defaultValue={inicial.vigenciaMaxima}
            erro={e.vigenciaMaxima}
            opcional
            ajuda="Data máxima somando todas as prorrogações (serviços contínuos: até 10 anos)."
          />
        )}
      </Grupo>

      <Grupo
        titulo="Valores e revisão de preços"
        descricao={repactua ? "Contratos com mão de obra exclusiva são repactuados a cada ano, a partir da data-base da convenção coletiva." : "O reajuste anual conta a partir da data do orçamento estimado."}
      >
        <Campo rotulo="Valor global" name="valorGlobal" inputMode="decimal" defaultValue={inicial.valorGlobal} erro={e.valorGlobal} opcional placeholder="R$ 0,00" />
        <Campo rotulo="Valor mensal" name="valorMensal" inputMode="decimal" defaultValue={inicial.valorMensal} erro={e.valorMensal} opcional placeholder="R$ 0,00" />
        <Campo
          rotulo={repactua ? "Data-base da repactuação" : "Data do orçamento (data-base do reajuste)"}
          name="dataBase"
          type="date"
          defaultValue={inicial.dataBase}
          erro={e.dataBase}
          opcional
          ajuda={repactua ? "Data-base da convenção ou do acordo coletivo da categoria." : "Se ficar em branco, conta do início da vigência."}
        />
        {!repactua && <Campo rotulo="Índice de reajuste" name="indiceReajuste" defaultValue={inicial.indiceReajuste} erro={e.indiceReajuste} opcional placeholder="Ex.: IPCA" />}
      </Grupo>

      <Grupo titulo="Pagamento e Contratos.gov.br" descricao="Usados na fiscalização mensal e no guia do Instrumento de Cobrança.">
        <Selecao rotulo="Tipo de lista no Contratos.gov.br" name="tipoLista" defaultValue={inicial.tipoLista} erro={e.tipoLista} opcional>
          <option value="">Não informado</option>
          {Object.entries(ROTULO_TIPO_LISTA).map(([v, r]) => (
            <option key={v} value={v}>
              {r}
            </option>
          ))}
        </Selecao>
        <Campo
          rotulo="Prazo de pagamento no Termo de Referência"
          name="prazoPagamentoDias"
          type="number"
          min={1}
          max={90}
          defaultValue={inicial.prazoPagamentoDias}
          erro={e.prazoPagamentoDias}
          opcional
          ajuda="Em dias, contados do ateste. Serve para conferir com o prazo da IN 77/2022."
        />
      </Grupo>

      <Grupo titulo="Observações">
        <div className="sm:col-span-2">
          <AreaTexto rotulo="Observações" name="observacoes" defaultValue={inicial.observacoes} opcional rows={3} />
        </div>
      </Grupo>

      {!inicial.id && (
        <label className="flex items-start gap-3 rounded-lg border border-borda bg-superficie p-4">
          <input type="checkbox" name="criarMarcos" value="sim" defaultChecked className="mt-1 size-5 accent-[var(--primaria)]" />
          <span>
            <span className="font-medium">Criar os prazos automaticamente</span>
            <span className="block text-sm text-texto-suave">
              Prorrogação no fim da vigência e {repactua ? "repactuação" : "reajuste"} no aniversário da data-base. Você pode ajustar depois.
            </span>
          </span>
        </label>
      )}

      <div className="flex gap-3">
        <Botao type="submit" disabled={pendente}>
          {pendente ? "Salvando…" : "Salvar contrato"}
        </Botao>
        <BotaoLink href={inicial.id ? `/painel/contratos/${inicial.id}` : "/painel/contratos"} variante="fantasma">
          Cancelar
        </BotaoLink>
      </div>
    </form>
  );
}
