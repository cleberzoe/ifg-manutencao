"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useAcao } from "@/ui/usar-acao";
import { Botao } from "@/ui/components/botao";
import { AreaTexto, Campo, Selecao } from "@/ui/components/campo";
import { Aviso } from "@/ui/components/aviso";
import type { EstadoForm } from "@/core/acoes";
import { salvarGuiaAcao } from "../acoes-documentos";

interface CampoGuia {
  id: number;
  aba: number;
  rotulo: string;
  origem: string;
  ajuda: string;
}

let proximo = 1;

export function EditorGuia({
  inicial,
  origens,
}: {
  inicial: { conferidoEm: string; linkManual: string; acesso: string; caminhoEmpenho: string; alertas: string; abas: string[]; campos: Omit<CampoGuia, "id">[] };
  origens: { valor: string; rotulo: string }[];
}) {
  // A gravação cria uma versão nova; o formulário fica como está (não volta ao início)
  const [estado, acao, pendente] = useAcao<EstadoForm>(async (s, f) => ({ ...(await salvarGuiaAcao(s, f)), ok: false }), {});
  const [abas, setAbas] = useState(inicial.abas);
  const [campos, setCampos] = useState<CampoGuia[]>(() => inicial.campos.map((c) => ({ ...c, id: proximo++ })));
  const mudar = (id: number, m: Partial<CampoGuia>) => setCampos((l) => l.map((x) => (x.id === id ? { ...x, ...m } : x)));
  const mover = (i: number, d: -1 | 1) =>
    setCampos((l) => {
      const n = [...l];
      const j = i + d;
      if (j < 0 || j >= n.length) return l;
      [n[i], n[j]] = [n[j]!, n[i]!];
      return n;
    });
  const e = estado.erros ?? {};
  return (
    <form onSubmit={acao} className="flex flex-col gap-6" noValidate>
      {estado.erro && <Aviso tipo="erro">{estado.erro}</Aviso>}
      {estado.mensagem && <Aviso tipo="sucesso">{estado.mensagem}</Aviso>}
      <div className="grid gap-4 @xl:grid-cols-[12rem_1fr]">
        <Campo rotulo="Conferido em" name="conferidoEm" type="date" defaultValue={inicial.conferidoEm} erro={e.conferidoEm} />
        <Campo rotulo="Manual oficial" name="linkManual" type="url" defaultValue={inicial.linkManual} erro={e.linkManual} />
      </div>
      <AreaTexto rotulo="Como chegar ao Instrumento de cobrança" ajuda="Um passo por linha." name="acesso" defaultValue={inicial.acesso} rows={5} erro={e.acesso} />
      <AreaTexto rotulo="Caminho para empenho sem contrato" name="caminhoEmpenho" opcional defaultValue={inicial.caminhoEmpenho} rows={2} />
      <AreaTexto rotulo="Alertas" ajuda="Um por linha. Aparecem em destaque antes das abas." name="alertas" opcional defaultValue={inicial.alertas} rows={5} />

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 font-semibold">Abas</legend>
        {abas.map((a, i) => (
          <div key={i} className="flex items-end gap-2">
            <div className="flex-1">
              <Campo rotulo={`Aba ${i + 1}`} name="aba" value={a} onChange={(ev) => setAbas((l) => l.map((x, j) => (j === i ? ev.target.value : x)))} />
            </div>
            {i === abas.length - 1 && abas.length > 1 && !campos.some((c) => c.aba === i + 1) && (
              <Botao variante="fantasma" onClick={() => setAbas((l) => l.slice(0, -1))} aria-label={`Remover aba ${i + 1}`}>
                <Trash2 aria-hidden className="size-4" />
              </Botao>
            )}
          </div>
        ))}
        <div>
          <Botao variante="fantasma" onClick={() => setAbas((l) => [...l, ""])}>
            <Plus aria-hidden className="size-4" /> Incluir aba
          </Botao>
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 font-semibold">Campos</legend>
        <ol className="flex flex-col gap-3">
          {campos.map((c, i) => (
            <li key={c.id} className="grid gap-3 rounded-lg border border-borda p-3 @3xl:grid-cols-[10rem_1fr_14rem]">
              <Selecao rotulo={`Campo ${i + 1}: aba`} name="campoAba" value={c.aba} onChange={(ev) => mudar(c.id, { aba: Number(ev.target.value) })}>
                {abas.map((a, j) => (
                  <option key={j} value={j + 1}>
                    {j + 1}. {a}
                  </option>
                ))}
              </Selecao>
              <Campo rotulo="Nome no Contratos.gov.br" name="campoRotulo" value={c.rotulo} onChange={(ev) => mudar(c.id, { rotulo: ev.target.value })} />
              <Selecao rotulo="Valor mostrado" name="campoOrigem" value={c.origem} onChange={(ev) => mudar(c.id, { origem: ev.target.value })}>
                {origens.map((o) => (
                  <option key={o.valor} value={o.valor}>
                    {o.rotulo}
                  </option>
                ))}
              </Selecao>
              <div className="@3xl:col-span-3">
                <Campo rotulo="Ajuda" name="campoAjuda" opcional value={c.ajuda} onChange={(ev) => mudar(c.id, { ajuda: ev.target.value })} />
              </div>
              <div className="flex gap-1 @3xl:col-span-3">
                <Botao variante="fantasma" onClick={() => mover(i, -1)} disabled={i === 0} aria-label={`Subir campo ${i + 1}`}>
                  <ArrowUp aria-hidden className="size-4" />
                </Botao>
                <Botao variante="fantasma" onClick={() => mover(i, 1)} disabled={i === campos.length - 1} aria-label={`Descer campo ${i + 1}`}>
                  <ArrowDown aria-hidden className="size-4" />
                </Botao>
                <Botao variante="fantasma" onClick={() => setCampos((l) => l.filter((x) => x.id !== c.id))} aria-label={`Remover campo ${i + 1}`}>
                  <Trash2 aria-hidden className="size-4" />
                </Botao>
              </div>
            </li>
          ))}
        </ol>
        <div>
          <Botao variante="fantasma" onClick={() => setCampos((l) => [...l, { id: proximo++, aba: abas.length, rotulo: "", origem: "lembrete", ajuda: "" }])}>
            <Plus aria-hidden className="size-4" /> Incluir campo
          </Botao>
        </div>
      </fieldset>

      <Campo rotulo="O que mudou nesta versão" name="observacao" opcional placeholder="Ex.: aba Itens ganhou o campo Unidade" />
      <div>
        <Botao type="submit" disabled={pendente}>
          {pendente ? "Gravando…" : "Gravar nova versão do guia"}
        </Botao>
      </div>
    </form>
  );
}
