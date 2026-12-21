"use client";

import { useState, useTransition } from "react";
import { Plus, Sparkles, Trash2 } from "lucide-react";
import { useAcao } from "@/ui/usar-acao";
import { Botao } from "@/ui/components/botao";
import { Campo, Selecao } from "@/ui/components/campo";
import { Aviso } from "@/ui/components/aviso";
import type { EstadoForm } from "@/core/acoes";
import { aplicarMarcacaoAcao, criarModeloAcao, criarTipoAcao, novaVersaoAcao, salvarItensAcao, sugerirMarcacaoAcao } from "../acoes-documentos";

function Retorno({ estado }: { estado: EstadoForm }) {
  if (estado.erro) return <Aviso tipo="erro">{estado.erro}</Aviso>;
  if (estado.erros && Object.keys(estado.erros).length) return <Aviso tipo="erro">Corrija os campos marcados.</Aviso>;
  if (estado.ok && estado.mensagem) return <Aviso tipo="sucesso">{estado.mensagem}</Aviso>;
  return null;
}

type Opcao = { valor: string; rotulo: string };

export function FormularioModelo({ tipos, tiposContrato, contratos }: { tipos: Opcao[]; tiposContrato: Opcao[]; contratos: Opcao[] }) {
  const [estado, acao, pendente] = useAcao<EstadoForm>(criarModeloAcao, {});
  const [escopo, setEscopo] = useState("GERAL");
  const e = estado.erros ?? {};
  return (
    <form onSubmit={acao} className="flex flex-col gap-4" noValidate>
      <Retorno estado={estado} />
      <div className="grid gap-4 @xl:grid-cols-2">
        <Selecao rotulo="Tipo de documento" name="tipoDocumentoId" erro={e.tipoDocumentoId} defaultValue="">
          <option value="" disabled>
            Escolha…
          </option>
          {tipos.map((t) => (
            <option key={t.valor} value={t.valor}>
              {t.rotulo}
            </option>
          ))}
        </Selecao>
        <Campo rotulo="Nome do modelo" name="nome" erro={e.nome} placeholder="Ex.: Termo provisório – limpeza" />
      </div>
      <div className="grid gap-4 @xl:grid-cols-2">
        <Selecao rotulo="Vale para" name="escopo" value={escopo} onChange={(ev) => setEscopo(ev.target.value)}>
          <option value="GERAL">Todos os contratos</option>
          <option value="TIPO_CONTRATO">Um tipo de contrato</option>
          <option value="CONTRATO">Um contrato</option>
        </Selecao>
        {escopo === "TIPO_CONTRATO" && (
          <Selecao rotulo="Tipo de contrato" name="tipoContrato" erro={e.tipoContrato} defaultValue="">
            <option value="" disabled>
              Escolha…
            </option>
            {tiposContrato.map((t) => (
              <option key={t.valor} value={t.valor}>
                {t.rotulo}
              </option>
            ))}
          </Selecao>
        )}
        {escopo === "CONTRATO" && (
          <Selecao rotulo="Contrato" name="contratoId" erro={e.contratoId} defaultValue="">
            <option value="" disabled>
              Escolha…
            </option>
            {contratos.map((t) => (
              <option key={t.valor} value={t.valor}>
                {t.rotulo}
              </option>
            ))}
          </Selecao>
        )}
      </div>
      <Campo
        rotulo="Arquivo .docx"
        name="arquivo"
        type="file"
        accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        erro={e.arquivo}
        ajuda="Pode ser um modelo com marcadores como {{mes_referencia}} ou um documento real de um mês anterior: depois você indica os trechos que mudam."
      />
      <div>
        <Botao type="submit" disabled={pendente}>
          {pendente ? "Enviando…" : "Enviar modelo"}
        </Botao>
      </div>
    </form>
  );
}

export function FormularioTipo() {
  const [estado, acao, pendente] = useAcao<EstadoForm>(criarTipoAcao, {});
  const e = estado.erros ?? {};
  return (
    <form onSubmit={acao} className="flex flex-col gap-4" noValidate>
      <Retorno estado={estado} />
      <div className="grid gap-4 @xl:grid-cols-2">
        <Campo rotulo="Nome do tipo" name="nome" erro={e.nome} placeholder="Ex.: Notificação à contratada" />
        <Campo rotulo="Descrição" name="descricao" opcional />
      </div>
      <div>
        <Botao type="submit" variante="secundario" disabled={pendente}>
          {pendente ? "Salvando…" : "Criar tipo"}
        </Botao>
      </div>
    </form>
  );
}

export function FormularioVersao({ modeloId }: { modeloId: string }) {
  const [estado, acao, pendente] = useAcao<EstadoForm>(novaVersaoAcao, {});
  const e = estado.erros ?? {};
  return (
    <form onSubmit={acao} className="flex flex-col gap-4" noValidate>
      <Retorno estado={estado} />
      <input type="hidden" name="modeloId" value={modeloId} />
      <Campo rotulo="Arquivo .docx" name="arquivo" type="file" accept=".docx" erro={e.arquivo} />
      <Campo rotulo="O que mudou" name="observacao" opcional placeholder="Ex.: cláusula de glosa revisada" />
      <div>
        <Botao type="submit" variante="secundario" disabled={pendente}>
          {pendente ? "Enviando…" : "Enviar nova versão"}
        </Botao>
      </div>
    </form>
  );
}

interface Linha {
  id: number;
  trecho: string;
  campo: string;
  motivo?: string;
  usar: boolean;
}

let proximo = 1;

/**
 * Marcação dos trechos variáveis: a IA propõe (se ligada) ou a pessoa indica à mão.
 * Nada vira marcador sem a pessoa marcar a linha.
 */
export function Marcacao({ modeloId, versaoId, campos, iaLigada }: { modeloId: string; versaoId: string; campos: Opcao[]; iaLigada: boolean }) {
  const [estado, acao, pendente] = useAcao<EstadoForm>(aplicarMarcacaoAcao, {});
  const [linhas, setLinhas] = useState<Linha[]>([]);
  const [erroIA, setErroIA] = useState("");
  const [buscando, iniciar] = useTransition();
  const sugerir = () =>
    iniciar(async () => {
      setErroIA("");
      const r = await sugerirMarcacaoAcao(versaoId);
      if (r.erro) setErroIA(r.erro);
      if (r.propostas) setLinhas(r.propostas.map((p) => ({ id: proximo++, trecho: p.trecho, campo: p.campo, motivo: p.motivo, usar: false })));
    });
  const mudar = (id: number, m: Partial<Linha>) => setLinhas((l) => l.map((x) => (x.id === id ? { ...x, ...m } : x)));
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-3">
        {iaLigada && (
          <Botao variante="secundario" onClick={sugerir} disabled={buscando}>
            <Sparkles aria-hidden className="size-4" />
            {buscando ? "Lendo o documento…" : "Sugerir trechos com IA"}
          </Botao>
        )}
        <Botao variante="fantasma" onClick={() => setLinhas((l) => [...l, { id: proximo++, trecho: "", campo: "", usar: true }])}>
          <Plus aria-hidden className="size-4" /> Indicar trecho à mão
        </Botao>
      </div>
      <p aria-live="polite" className="sr-only">
        {buscando ? "Lendo o documento" : linhas.length ? `${linhas.length} trechos para conferir` : ""}
      </p>
      {erroIA && <Aviso tipo="alerta">{erroIA}</Aviso>}
      {linhas.length > 0 && (
        <form onSubmit={acao} className="flex flex-col gap-4">
          <input type="hidden" name="versaoId" value={versaoId} />
          <input type="hidden" name="modeloId" value={modeloId} />
          <Retorno estado={estado} />
          <p className="text-sm text-texto-suave">Marque cada trecho que deve virar marcador. O trecho precisa estar escrito igual ao documento.</p>
          <ul className="flex flex-col gap-3">
            {linhas.map((l, i) => (
              <li key={l.id} className="grid gap-3 rounded-lg border border-borda p-3 @2xl:grid-cols-[auto_1fr_16rem_auto] @2xl:items-end">
                <label className="flex min-h-11 items-center gap-2 font-medium">
                  <input type="checkbox" name="usar" value={i} checked={l.usar} onChange={(e) => mudar(l.id, { usar: e.target.checked })} className="size-5" />
                  Usar
                </label>
                <div>
                  <Campo rotulo={`Trecho ${i + 1}`} name="trecho" value={l.trecho} onChange={(e) => mudar(l.id, { trecho: e.target.value })} />
                  {l.motivo && <p className="mt-1 text-sm text-texto-suave">IA: {l.motivo}</p>}
                </div>
                <Selecao rotulo="Vira o campo" name="campo" value={l.campo} onChange={(e) => mudar(l.id, { campo: e.target.value })}>
                  <option value="">Escolha…</option>
                  {campos.map((c) => (
                    <option key={c.valor} value={c.valor}>
                      {c.rotulo}
                    </option>
                  ))}
                </Selecao>
                <Botao variante="fantasma" onClick={() => setLinhas((x) => x.filter((y) => y.id !== l.id))} aria-label={`Remover trecho ${i + 1}`}>
                  <Trash2 aria-hidden className="size-4" />
                </Botao>
              </li>
            ))}
          </ul>
          <div>
            <Botao type="submit" disabled={pendente || !linhas.some((l) => l.usar)}>
              {pendente ? "Gravando…" : "Gravar nova versão com os marcadores"}
            </Botao>
          </div>
        </form>
      )}
    </div>
  );
}

interface LinhaItemLista {
  id: number;
  pergunta: string;
  documento: string;
  obrigatorio: boolean;
}

export function EditorItensLista({ modeloId, itens }: { modeloId: string; itens: Omit<LinhaItemLista, "id">[] }) {
  const [estado, acao, pendente] = useAcao<EstadoForm>(salvarItensAcao, {});
  const [linhas, setLinhas] = useState<LinhaItemLista[]>(() => itens.map((i) => ({ ...i, id: proximo++ })));
  const mudar = (id: number, m: Partial<LinhaItemLista>) => setLinhas((l) => l.map((x) => (x.id === id ? { ...x, ...m } : x)));
  return (
    <form onSubmit={acao} className="flex flex-col gap-4">
      <input type="hidden" name="modeloId" value={modeloId} />
      <Retorno estado={estado} />
      <ol className="flex flex-col gap-3">
        {linhas.map((l, i) => (
          <li key={l.id} className="grid gap-3 rounded-lg border border-borda p-3 @2xl:grid-cols-[1fr_14rem_auto_auto] @2xl:items-end">
            <Campo rotulo={`Item ${i + 1}`} name="pergunta" value={l.pergunta} onChange={(e) => mudar(l.id, { pergunta: e.target.value })} />
            <Campo rotulo="Documento esperado" name="documento" opcional value={l.documento} onChange={(e) => mudar(l.id, { documento: e.target.value })} />
            <label className="flex min-h-11 items-center gap-2">
              <input type="checkbox" name="obrigatorio" value={i} checked={l.obrigatorio} onChange={(e) => mudar(l.id, { obrigatorio: e.target.checked })} className="size-5" />
              Obrigatório
            </label>
            <Botao variante="fantasma" onClick={() => setLinhas((x) => x.filter((y) => y.id !== l.id))} aria-label={`Remover item ${i + 1}`}>
              <Trash2 aria-hidden className="size-4" />
            </Botao>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-3">
        <Botao variante="fantasma" onClick={() => setLinhas((l) => [...l, { id: proximo++, pergunta: "", documento: "", obrigatorio: true }])}>
          <Plus aria-hidden className="size-4" /> Incluir item
        </Botao>
        <Botao type="submit" disabled={pendente}>
          {pendente ? "Salvando…" : "Salvar itens"}
        </Botao>
      </div>
    </form>
  );
}
