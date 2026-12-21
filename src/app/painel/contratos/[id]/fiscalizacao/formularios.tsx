"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { useAcao } from "@/ui/usar-acao";
import { Botao, BotaoLink } from "@/ui/components/botao";
import { AreaTexto, Campo, Selecao } from "@/ui/components/campo";
import { Aviso } from "@/ui/components/aviso";
import type { EstadoForm } from "@/core/acoes";
import { ROTULO_INSTRUMENTO, ROTULO_MODO_GLOSA, ROTULO_RETENCAO, ROTULO_STATUS_FISC } from "@/modules/contratos/fiscalizacao/rotulos";
import {
  adicionarGlosaAcao,
  confirmarNotaAcao,
  criarFiscalizacaoAcao,
  marcarLancadaAcao,
  mudarStatusAcao,
  salvarEmpenhoAcao,
  salvarItemAcao,
  salvarConfiguracaoAcao,
  salvarNotaAcao,
} from "../../acoes-fiscalizacao";

function Retorno({ estado }: { estado: EstadoForm }) {
  if (estado.erro) return <Aviso tipo="erro">{estado.erro}</Aviso>;
  if (estado.erros?.nota) return <Aviso tipo="erro">{estado.erros.nota}</Aviso>;
  if (estado.erros && Object.keys(estado.erros).length) return <Aviso tipo="erro">Corrija os campos marcados.</Aviso>;
  if (estado.ok && estado.mensagem) return <Aviso tipo="sucesso">{estado.mensagem}</Aviso>;
  return null;
}

// --- Contrato: itens e empenhos ------------------------------------------------

export function FormularioItemContrato({ contratoId, proximo }: { contratoId: string; proximo: number }) {
  const [estado, acao, pendente] = useAcao<EstadoForm>(salvarItemAcao, {});
  const e = estado.erros ?? {};
  return (
    <form onSubmit={acao} className="flex flex-col gap-4" noValidate>
      <Retorno estado={estado} />
      <input type="hidden" name="contratoId" value={contratoId} />
      <div className="grid gap-4 sm:grid-cols-[6rem_1fr]">
        <Campo rotulo="Nº" name="numero" type="number" min={1} defaultValue={proximo} key={proximo} erro={e.numero} />
        <Campo rotulo="Descrição" name="descricao" erro={e.descricao} placeholder="Ex.: Serviço de limpeza – posto de 44 h" />
      </div>
      <div className="grid gap-4 @xl:grid-cols-3">
        <Campo rotulo="Unidade" name="unidade" opcional placeholder="Ex.: mês, posto, un" />
        <Campo rotulo="Quantidade" name="quantidade" inputMode="decimal" erro={e.quantidade} placeholder="Ex.: 12" />
        <Campo rotulo="Valor unitário" name="valorUnitario" inputMode="decimal" erro={e.valorUnitario} placeholder="Ex.: 38.450,00" />
      </div>
      <div>
        <Botao type="submit" disabled={pendente}>
          {pendente ? "Salvando…" : "Incluir item"}
        </Botao>
      </div>
    </form>
  );
}

export function FormularioEmpenho({ contratoId }: { contratoId: string }) {
  const [estado, acao, pendente] = useAcao<EstadoForm>(salvarEmpenhoAcao, {});
  const e = estado.erros ?? {};
  return (
    <form onSubmit={acao} className="flex flex-col gap-4" noValidate>
      <Retorno estado={estado} />
      <input type="hidden" name="contratoId" value={contratoId} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo rotulo="Número do empenho" name="numero" erro={e.numero} placeholder="Ex.: 2026NE000123" className="uppercase" />
        <Campo rotulo="Subelemento" name="subelemento" opcional placeholder="Ex.: 37" />
        <Campo rotulo="Valor" name="valor" inputMode="decimal" erro={e.valor} placeholder="Ex.: 150.000,00" />
        <Campo rotulo="Saldo atual" name="saldo" inputMode="decimal" opcional erro={e.saldo} ajuda="Confira em Ações › Empenhos no Contratos.gov.br." />
      </div>
      <div>
        <Botao type="submit" disabled={pendente}>
          {pendente ? "Salvando…" : "Incluir empenho"}
        </Botao>
      </div>
    </form>
  );
}

// --- Fiscalização -------------------------------------------------------------

export function FormularioNovaFiscalizacao({ contratoId, sugestao }: { contratoId: string; sugestao: string }) {
  const [estado, acao, pendente] = useAcao<EstadoForm>(criarFiscalizacaoAcao, {});
  const e = estado.erros ?? {};
  return (
    <form onSubmit={acao} className="flex flex-wrap items-end gap-3" noValidate>
      <input type="hidden" name="contratoId" value={contratoId} />
      <div className="w-56">
        <Campo rotulo="Mês de referência" name="competencia" type="month" defaultValue={sugestao} erro={e.competencia} />
      </div>
      <Botao type="submit" disabled={pendente}>
        {pendente ? "Abrindo…" : "Abrir fiscalização"}
      </Botao>
    </form>
  );
}

export function BotaoStatus({
  id,
  version,
  para,
  rotulo,
  variante,
}: {
  id: string;
  version: number;
  para: string;
  rotulo: string;
  variante?: "primario" | "secundario" | "fantasma";
}) {
  const [estado, acao, pendente] = useAcao<EstadoForm>(mudarStatusAcao, {});
  return (
    <form onSubmit={acao} className="flex flex-col gap-2">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="version" value={version} />
      <input type="hidden" name="para" value={para} />
      {estado.erros?.para && <Aviso tipo="erro">{estado.erros.para}</Aviso>}
      <Botao type="submit" variante={variante} disabled={pendente} title={ROTULO_STATUS_FISC[para as keyof typeof ROTULO_STATUS_FISC]}>
        {pendente ? "Salvando…" : rotulo}
      </Botao>
    </form>
  );
}

// --- Nota --------------------------------------------------------------------------

export interface LinhaItem {
  descricao: string;
  unidade: string;
  quantidade: string;
  valorUnitario: string;
  valorTotal: string;
  contratoItemId: string;
}
export interface DadosFormNota {
  id?: string;
  /** Arquivo já enviado (PDF ou foto), mostrado ao lado do formulário. */
  arquivoId?: string;
  fiscalizacaoId: string;
  tipoInstrumento: string;
  numero: string;
  serie: string;
  chave: string;
  dataEmissao: string;
  dataRecebimento: string;
  dataAteste: string;
  cnpjEmitente: string;
  cnpjTomador: string;
  competencia: string;
  valorBruto: string;
  juros: string;
  multa: string;
  itens: LinhaItem[];
  retencoes: { tipo: string; valor: string }[];
}

const pequeno = "min-h-11 w-full rounded-md border border-borda-controle bg-superficie px-2 text-[0.9375rem]";

export function FormularioNota({
  inicial,
  itensContrato,
  voltar,
}: {
  inicial: DadosFormNota;
  itensContrato: { id: string; rotulo: string }[];
  voltar: string;
}) {
  const [estado, acao, pendente] = useAcao<EstadoForm>(salvarNotaAcao, {});
  const [itens, setItens] = useState<LinhaItem[]>(
    inicial.itens.length
      ? inicial.itens
      : [
          {
            descricao: "",
            unidade: "",
            quantidade: "1",
            valorUnitario: "",
            valorTotal: "",
            contratoItemId: "",
          },
        ],
  );
  const [retencoes, setRetencoes] = useState(inicial.retencoes);
  const [tipo, setTipo] = useState(inicial.tipoInstrumento);
  const e = estado.erros ?? {};
  const mudarItem = (i: number, campo: keyof LinhaItem, v: string) => setItens((l) => l.map((x, j) => (j === i ? { ...x, [campo]: v } : x)));
  return (
    <form onSubmit={acao} className="@container flex max-w-4xl flex-col gap-8" noValidate>
      <Retorno estado={estado} />
      {inicial.id && <input type="hidden" name="id" value={inicial.id} />}
      {inicial.arquivoId && <input type="hidden" name="arquivoId" value={inicial.arquivoId} />}
      <input type="hidden" name="fiscalizacaoId" value={inicial.fiscalizacaoId} />
      <input type="hidden" name="itens" value={JSON.stringify(itens)} />
      <input type="hidden" name="retencoes" value={JSON.stringify(retencoes)} />

      <fieldset className="grid gap-4 @xl:grid-cols-3">
        <legend className="mb-3 text-lg font-semibold tracking-tight">Documento</legend>
        <div className="@xl:col-span-2">
          <Selecao rotulo="Tipo de documento" name="tipoInstrumento" value={tipo} onChange={(ev) => setTipo(ev.target.value)} erro={e.tipoInstrumento}>
            <option value="">Escolha…</option>
            {Object.entries(ROTULO_INSTRUMENTO).map(([v, r]) => (
              <option key={v} value={v}>
                {r}
              </option>
            ))}
          </Selecao>
        </div>
        <Campo rotulo="Mês de referência" name="competencia" type="month" defaultValue={inicial.competencia} erro={e.competencia} opcional />
        <Campo rotulo="Número" name="numero" defaultValue={inicial.numero} erro={e.numero} />
        <Campo rotulo="Série" name="serie" defaultValue={inicial.serie} opcional />
        <Campo rotulo="Data de emissão" name="dataEmissao" type="date" defaultValue={inicial.dataEmissao} erro={e.dataEmissao} />
        {tipo === "NFE" && (
          <div className="@xl:col-span-3">
            <Campo rotulo="Chave de acesso" name="chave" defaultValue={inicial.chave} erro={e.chave} inputMode="numeric" ajuda="Os 44 números da NF-e." />
          </div>
        )}
        {tipo !== "NFE" && <input type="hidden" name="chave" value={inicial.chave} />}
        <Campo rotulo="CNPJ do emitente" name="cnpjEmitente" defaultValue={inicial.cnpjEmitente} erro={e.cnpjEmitente} inputMode="numeric" />
        <Campo rotulo="CNPJ do tomador" name="cnpjTomador" defaultValue={inicial.cnpjTomador} opcional inputMode="numeric" />
        {inicial.arquivoId ? (
          e.arquivo && (
            <p className="text-sm font-medium text-perigo @xl:col-span-3" role="alert">
              {e.arquivo}
            </p>
          )
        ) : (
          <Campo
            rotulo="Arquivo da nota"
            name="arquivo"
            type="file"
            accept="application/pdf,image/jpeg,image/png,image/webp"
            opcional
            erro={e.arquivo}
            className="py-1.5"
            ajuda="PDF ou imagem, até 4 MB."
          />
        )}
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 text-lg font-semibold tracking-tight">Itens</legend>
        {e.itens && (
          <p className="text-sm font-medium text-perigo" role="alert">
            {e.itens}
          </p>
        )}
        {itens.map((it, i) => (
          <div key={i} className="grid gap-2 rounded-lg border border-borda p-3 @2xl:grid-cols-[1fr_5rem_6rem_8rem_8rem_auto]">
            <label className="flex flex-col gap-1 text-sm font-medium @2xl:col-span-6">
              Item do contrato
              <select value={it.contratoItemId} onChange={(ev) => mudarItem(i, "contratoItemId", ev.target.value)} className={pequeno}>
                <option value="">Não associado</option>
                {itensContrato.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.rotulo}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium">
              Descrição
              <input value={it.descricao} onChange={(ev) => mudarItem(i, "descricao", ev.target.value)} className={pequeno} />
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium">
              Unidade
              <input value={it.unidade} onChange={(ev) => mudarItem(i, "unidade", ev.target.value)} className={pequeno} />
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium">
              Quantidade
              <input value={it.quantidade} onChange={(ev) => mudarItem(i, "quantidade", ev.target.value)} inputMode="decimal" className={pequeno} />
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium">
              Valor unitário
              <input value={it.valorUnitario} onChange={(ev) => mudarItem(i, "valorUnitario", ev.target.value)} inputMode="decimal" className={pequeno} />
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium">
              Valor total
              <input value={it.valorTotal} onChange={(ev) => mudarItem(i, "valorTotal", ev.target.value)} inputMode="decimal" className={pequeno} />
            </label>
            <div className="flex items-end">
              <button
                type="button"
                onClick={() => setItens((l) => l.filter((_, j) => j !== i))}
                disabled={itens.length === 1}
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md text-perigo hover:bg-perigo-sutil disabled:opacity-40"
              >
                <Trash2 aria-hidden className="size-4" />
                <span className="sr-only">Tirar o item {i + 1}</span>
              </button>
            </div>
          </div>
        ))}
        <div>
          <Botao
            type="button"
            variante="secundario"
            onClick={() =>
              setItens((l) => [
                ...l,
                {
                  descricao: "",
                  unidade: "",
                  quantidade: "1",
                  valorUnitario: "",
                  valorTotal: "",
                  contratoItemId: "",
                },
              ])
            }
          >
            <Plus aria-hidden className="size-4" /> Incluir item
          </Botao>
        </div>
      </fieldset>

      <fieldset className="grid gap-4 @xl:grid-cols-3">
        <legend className="mb-3 text-lg font-semibold tracking-tight">Valores</legend>
        <Campo
          rotulo="Valor bruto (faturado)"
          name="valorBruto"
          defaultValue={inicial.valorBruto}
          erro={e.valorBruto}
          inputMode="decimal"
          placeholder="Ex.: 12.345,67"
        />
        <Campo rotulo="Juros" name="juros" defaultValue={inicial.juros} erro={e.juros} inputMode="decimal" opcional />
        <Campo rotulo="Multa" name="multa" defaultValue={inicial.multa} erro={e.multa} inputMode="decimal" opcional />
        <div className="flex flex-col gap-2 @xl:col-span-3">
          <p className="text-[0.9375rem] font-medium">Retenções</p>
          {retencoes.map((r, i) => (
            <div key={i} className="flex flex-wrap items-end gap-2">
              <label className="flex w-40 flex-col gap-1 text-sm font-medium">
                Tributo
                <select
                  value={r.tipo}
                  onChange={(ev) => setRetencoes((l) => l.map((x, j) => (j === i ? { ...x, tipo: ev.target.value } : x)))}
                  className={pequeno}
                >
                  {Object.entries(ROTULO_RETENCAO).map(([v, t]) => (
                    <option key={v} value={v}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex w-40 flex-col gap-1 text-sm font-medium">
                Valor
                <input
                  value={r.valor}
                  onChange={(ev) => setRetencoes((l) => l.map((x, j) => (j === i ? { ...x, valor: ev.target.value } : x)))}
                  inputMode="decimal"
                  className={pequeno}
                />
              </label>
              <button
                type="button"
                onClick={() => setRetencoes((l) => l.filter((_, j) => j !== i))}
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md text-perigo hover:bg-perigo-sutil"
              >
                <Trash2 aria-hidden className="size-4" />
                <span className="sr-only">Tirar a retenção {r.tipo}</span>
              </button>
            </div>
          ))}
          <div>
            <Botao type="button" variante="secundario" onClick={() => setRetencoes((l) => [...l, { tipo: "INSS", valor: "" }])}>
              <Plus aria-hidden className="size-4" /> Incluir retenção
            </Botao>
          </div>
        </div>
      </fieldset>

      <fieldset className="grid gap-4 @xl:grid-cols-3">
        <legend className="mb-3 text-lg font-semibold tracking-tight">Datas do pagamento</legend>
        <Campo
          rotulo="Recebida em"
          name="dataRecebimento"
          type="date"
          defaultValue={inicial.dataRecebimento}
          erro={e.dataRecebimento}
          opcional
          ajuda="Quando a nota chegou ao fiscal."
        />
        <Campo
          rotulo="Atestada em"
          name="dataAteste"
          type="date"
          defaultValue={inicial.dataAteste}
          erro={e.dataAteste}
          opcional
          ajuda="Data do ateste (liquidação)."
        />
      </fieldset>

      <div className="flex gap-3">
        <Botao type="submit" disabled={pendente}>
          {pendente ? "Salvando…" : "Salvar nota"}
        </Botao>
        <BotaoLink href={voltar} variante="fantasma">
          Cancelar
        </BotaoLink>
      </div>
    </form>
  );
}

export function BotaoConfirmarNota({ notaId, bloqueado }: { notaId: string; bloqueado: boolean }) {
  const [estado, acao, pendente] = useAcao<EstadoForm>(confirmarNotaAcao, {});
  return (
    <form onSubmit={acao} className="flex flex-col gap-2">
      <input type="hidden" name="notaId" value={notaId} />
      {estado.erro && <Aviso tipo="erro">{estado.erro}</Aviso>}
      <Botao type="submit" disabled={pendente || bloqueado}>
        {pendente ? "Conferindo…" : "Confirmar conferência"}
      </Botao>
    </form>
  );
}

export function FormularioGlosa({ notaId, itens }: { notaId: string; itens: { id: string; rotulo: string }[] }) {
  const [estado, acao, pendente] = useAcao<EstadoForm>(adicionarGlosaAcao, {});
  const [modo, setModo] = useState("PERCENTUAL");
  const e = estado.erros ?? {};
  return (
    <form onSubmit={acao} className="flex flex-col gap-4" noValidate>
      <Retorno estado={estado} />
      <input type="hidden" name="notaId" value={notaId} />
      <div className="grid gap-4 @xl:grid-cols-3">
        <Selecao rotulo="Sobre" name="itemId" defaultValue="">
          <option value="">A nota inteira</option>
          {itens.map((i) => (
            <option key={i.id} value={i.id}>
              {i.rotulo}
            </option>
          ))}
        </Selecao>
        <Selecao rotulo="Forma" name="modo" value={modo} onChange={(ev) => setModo(ev.target.value)}>
          {Object.entries(ROTULO_MODO_GLOSA).map(([v, r]) => (
            <option key={v} value={v}>
              {r}
            </option>
          ))}
        </Selecao>
        {modo === "VALOR" ? (
          <Campo rotulo="Valor da glosa" name="valorInformado" inputMode="decimal" erro={e.valorInformado} placeholder="Ex.: 150,00" />
        ) : (
          <Campo rotulo="Percentual" name="percentual" inputMode="decimal" erro={e.percentual} placeholder="Ex.: 3,5" />
        )}
      </div>
      <AreaTexto rotulo="Motivo" name="motivo" erro={e.motivo} rows={2} placeholder="Ex.: Posto de limpeza do Bloco B descoberto em 3 dias do mês." />
      <Campo rotulo="Fundamento" name="fundamento" opcional placeholder="Ex.: Cláusula 12.3 do contrato; item 4 do IMR" />
      <div>
        <Botao type="submit" disabled={pendente}>
          {pendente ? "Salvando…" : "Registrar glosa"}
        </Botao>
      </div>
    </form>
  );
}

export function FormularioLancamento({ notaId, hoje }: { notaId: string; hoje: string }) {
  const [estado, acao, pendente] = useAcao<EstadoForm>(marcarLancadaAcao, {});
  return (
    <form onSubmit={acao} className="flex flex-wrap items-end gap-3" noValidate>
      <input type="hidden" name="notaId" value={notaId} />
      <div className="w-48">
        <Campo rotulo="Lançada em" name="data" type="date" defaultValue={hoje} erro={estado.erros?.data} />
      </div>
      <Botao type="submit" variante="secundario" disabled={pendente}>
        {pendente ? "Salvando…" : "Marcar como lançada"}
      </Botao>
      {estado.ok && (
        <p role="status" className="text-sm text-sucesso">
          {estado.mensagem}
        </p>
      )}
    </form>
  );
}

// --- Configuração -------------------------------------------------------------------

export function FormularioConfiguracao({ limite, cnpjs, limiteIA, ia }: { limite: string; cnpjs: string; limiteIA: string; ia: boolean }) {
  const [estado, acao, pendente] = useAcao<EstadoForm>(salvarConfiguracaoAcao, {});
  const e = estado.erros ?? {};
  return (
    <form onSubmit={acao} className="flex max-w-2xl flex-col gap-5" noValidate>
      <Retorno estado={estado} />
      <Campo
        rotulo="Limite do art. 75, II, da Lei 14.133"
        name="limitePequenosCredores"
        defaultValue={limite}
        erro={e.limitePequenosCredores}
        inputMode="decimal"
        ajuda="Atualizado todo ano por decreto. Até este valor, os prazos de liquidação e pagamento caem para 5 dias úteis. Em 2026: 65.492,11."
      />
      <AreaTexto
        rotulo="CNPJs do IFG aceitos como tomador"
        name="cnpjsTomador"
        defaultValue={cnpjs}
        opcional
        rows={3}
        ajuda="Um por linha. Notas com outro tomador recebem um alerta. Deixe vazio para não conferir."
      />
      {ia ? (
        <Campo
          rotulo="Limite mensal da IA, em tokens"
          name="iaLimiteMensal"
          defaultValue={limiteIA}
          erro={e.iaLimiteMensal}
          inputMode="numeric"
          opcional
          ajuda="Soma de entrada e saída no mês. Ao chegar nele, a leitura por IA para e o fiscal digita à mão. Uma nota de uma página usa cerca de 5 mil tokens. Vazio: sem limite."
        />
      ) : (
        // Sem a IA ligada, o limite fica guardado como está e não aparece.
        <input type="hidden" name="iaLimiteMensal" value={limiteIA} />
      )}
      <div>
        <Botao type="submit" disabled={pendente}>
          {pendente ? "Salvando…" : "Salvar configuração"}
        </Botao>
      </div>
    </form>
  );
}
