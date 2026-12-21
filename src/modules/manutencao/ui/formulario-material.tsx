"use client";

import { useAcao } from "@/ui/usar-acao";
import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { EstadoForm } from "@/core/acoes";
import { Aviso } from "@/ui/components/aviso";
import { Botao } from "@/ui/components/botao";
import { AreaTexto, Selecao } from "@/ui/components/campo";
import { salvarSolicitacaoAcao } from "../acoes-materiais";

export interface ItemForm {
  descricao: string;
  quantidade: string;
  unidade: string;
  valor: string;
  catmat: string;
  natureza: string;
}
const vazio = (): ItemForm => ({ descricao: "", quantidade: "1", unidade: "un", valor: "", catmat: "", natureza: "" });
const c = "min-h-11 w-full rounded-md border border-borda-controle bg-superficie px-2";

export function FormularioMaterial({
  inicial,
  locais,
  chamado,
}: {
  inicial: { id?: string; justificativa: string; localId: string; chamadoId: string; urgencia: string; links: string; itens: ItemForm[] };
  locais: { id: string; rotulo: string }[];
  chamado: { id: string; protocolo: string } | null;
}) {
  const [estado, acao, pendente] = useAcao<EstadoForm>(salvarSolicitacaoAcao, {});
  const [itens, setItens] = useState<ItemForm[]>(inicial.itens.length ? inicial.itens : [vazio()]);
  const e = estado.erros ?? {};
  const mudar = (i: number, k: keyof ItemForm, v: string) => setItens((l) => l.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  return (
    <form onSubmit={acao} className="flex max-w-4xl flex-col gap-5">
      {(estado.erro || Object.keys(e).length > 0) && <Aviso tipo="erro">{estado.erro ?? "Corrija os campos marcados abaixo."}</Aviso>}
      {inicial.id && <input type="hidden" name="id" value={inicial.id} />}
      {chamado && (
        <Aviso tipo="info">
          Ligada ao chamado <strong>{chamado.protocolo}</strong>. Ao enviar, o chamado passa para “Aguardando material”.
          <input type="hidden" name="chamadoId" value={chamado.id} />
        </Aviso>
      )}

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 text-lg font-semibold">Itens</legend>
        {e.itens && <p className="text-sm font-semibold text-perigo">{e.itens}</p>}
        {itens.map((it, i) => (
          <div key={i} className="rounded-lg border border-borda bg-superficie p-3">
            <div className="grid gap-3 sm:grid-cols-[1fr_7rem_6rem_auto]">
              <label className="flex flex-col gap-1 text-sm font-semibold">
                Descrição do item {i + 1}
                <input name="item_descricao" value={it.descricao} onChange={(ev) => mudar(i, "descricao", ev.target.value)} placeholder="Ex.: Lâmpada tubular LED 18 W, 120 cm" className={c} />
              </label>
              <label className="flex flex-col gap-1 text-sm font-semibold">
                Quantidade
                <input name="item_quantidade" inputMode="decimal" value={it.quantidade} onChange={(ev) => mudar(i, "quantidade", ev.target.value)} className={c} />
              </label>
              <label className="flex flex-col gap-1 text-sm font-semibold">
                Unidade
                <input name="item_unidade" list="unidades" value={it.unidade} onChange={(ev) => mudar(i, "unidade", ev.target.value)} className={c} />
              </label>
              <button type="button" disabled={itens.length === 1} onClick={() => setItens((l) => l.filter((_, j) => j !== i))} className="mt-6 inline-flex size-11 items-center justify-center rounded-md hover:bg-bg-sutil disabled:opacity-40">
                <Trash2 aria-hidden className="size-5" />
                <span className="sr-only">Remover item {i + 1}</span>
              </button>
            </div>
            <details className="mt-2">
              <summary className="min-h-11 cursor-pointer content-center text-sm font-semibold text-link">Dados para compra (opcional)</summary>
              <div className="mt-2 grid gap-3 sm:grid-cols-3">
                <label className="flex flex-col gap-1 text-sm font-semibold">Valor unitário estimado (R$)<input name="item_valor" inputMode="decimal" value={it.valor} onChange={(ev) => mudar(i, "valor", ev.target.value)} className={c} /></label>
                <label className="flex flex-col gap-1 text-sm font-semibold">Código CATMAT/CATSER<input name="item_catmat" value={it.catmat} onChange={(ev) => mudar(i, "catmat", ev.target.value)} className={c} /></label>
                <label className="flex flex-col gap-1 text-sm font-semibold">Natureza de despesa<input name="item_natureza" value={it.natureza} onChange={(ev) => mudar(i, "natureza", ev.target.value)} placeholder="3.3.90.30" className={c} /></label>
              </div>
            </details>
          </div>
        ))}
        <datalist id="unidades">
          {["un", "cx", "pct", "m", "m²", "kg", "L", "rolo", "par", "jogo"].map((u) => <option key={u} value={u} />)}
        </datalist>
        <Botao variante="secundario" onClick={() => setItens((l) => [...l, vazio()])} className="self-start">
          <Plus aria-hidden className="size-5" /> Adicionar item
        </Botao>
      </fieldset>

      <AreaTexto rotulo="Para que serve" name="justificativa" defaultValue={inicial.justificativa} erro={e.justificativa} rows={3} placeholder="Ex.: Repor as lâmpadas queimadas das salas do Bloco B; o estoque acabou." />
      <div className="grid gap-5 sm:grid-cols-2">
        <Selecao rotulo="Urgência" name="urgencia" defaultValue={inicial.urgencia}>
          <option value="NORMAL">Normal</option>
          <option value="ALTA">Alta</option>
          <option value="URGENTE">Urgente (há risco ou serviço parado)</option>
        </Selecao>
        <Selecao rotulo="Local" name="localId" defaultValue={inicial.localId} opcional>
          <option value="">Nenhum em especial</option>
          {locais.map((l) => <option key={l.id} value={l.id}>{l.rotulo}</option>)}
        </Selecao>
      </div>
      <AreaTexto rotulo="Links de referência" name="links" defaultValue={inicial.links} opcional rows={2} ajuda="Um por linha. Ex.: página do produto ou catálogo." />
      <div className="flex flex-wrap gap-3">
        <button type="submit" name="enviar" value="1" disabled={pendente} className="inline-flex min-h-11 items-center rounded-md bg-primaria px-4 font-semibold text-primaria-texto">
          {pendente ? "Enviando…" : "Enviar para a GEAD"}
        </button>
        <button type="submit" name="enviar" value="0" disabled={pendente} className="inline-flex min-h-11 items-center rounded-md border border-primaria px-4 font-semibold text-primaria">
          Salvar rascunho
        </button>
      </div>
    </form>
  );
}
