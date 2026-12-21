"use client";

import { useState } from "react";
import { Copy, FileText, Printer, Sparkles } from "lucide-react";
import { useAcao } from "@/ui/usar-acao";
import { Botao } from "@/ui/components/botao";
import { AreaTexto } from "@/ui/components/campo";
import { Aviso } from "@/ui/components/aviso";
import type { EstadoForm } from "@/core/acoes";
import { aprovarDocumentoAcao, gerarDocumentoAcao, gerarDocumentosDoMesAcao, salvarTextosAcao, sugerirTextosAcao } from "../../acoes-documentos";

function Retorno({ estado }: { estado: EstadoForm }) {
  if (estado.erro) return <Aviso tipo="erro">{estado.erro}</Aviso>;
  if (estado.erros && Object.keys(estado.erros).length) return <Aviso tipo="erro">{Object.values(estado.erros)[0]}</Aviso>;
  if (estado.ok && estado.mensagem) return <Aviso tipo="sucesso">{estado.mensagem}</Aviso>;
  return null;
}

export function GerarDocumentosDoMes({ fiscalizacaoId }: { fiscalizacaoId: string }) {
  const [estado, acao, pendente] = useAcao<EstadoForm>(gerarDocumentosDoMesAcao, {});
  return (
    <form onSubmit={acao} className="flex flex-col gap-3">
      <input type="hidden" name="fiscalizacaoId" value={fiscalizacaoId} />
      <Retorno estado={estado} />
      <div>
        <Botao type="submit" disabled={pendente}>
          <FileText aria-hidden className="size-4" />
          {pendente ? "Gerando…" : "Gerar documentos do mês"}
        </Botao>
      </div>
    </form>
  );
}

export function BotaoGerar({ fiscalizacaoId, codigo, rotulo }: { fiscalizacaoId: string; codigo: string; rotulo: string }) {
  const [estado, acao, pendente] = useAcao<EstadoForm>(gerarDocumentoAcao, {});
  return (
    <form onSubmit={acao} className="flex flex-col gap-2">
      <input type="hidden" name="fiscalizacaoId" value={fiscalizacaoId} />
      <input type="hidden" name="codigo" value={codigo} />
      <Retorno estado={estado} />
      <div>
        <Botao type="submit" variante="secundario" disabled={pendente}>
          {pendente ? "Gerando…" : rotulo}
        </Botao>
      </div>
    </form>
  );
}

export interface CampoTexto {
  chave: string;
  rotulo: string;
  valor: string;
  ia: boolean;
}

export function FormularioTextos({ documentoId, campos, iaLigada }: { documentoId: string; campos: CampoTexto[]; iaLigada: boolean }) {
  const [estado, acao, pendente] = useAcao<EstadoForm>(salvarTextosAcao, {});
  const [estadoIA, acaoIA, pendenteIA] = useAcao<EstadoForm>(sugerirTextosAcao, {});
  return (
    <div className="flex flex-col gap-4">
      {iaLigada && (
        <form onSubmit={acaoIA} className="flex flex-col gap-2">
          <input type="hidden" name="documentoId" value={documentoId} />
          <Retorno estado={estadoIA} />
          <div>
            <Botao type="submit" variante="secundario" disabled={pendenteIA}>
              <Sparkles aria-hidden className="size-4" />
              {pendenteIA ? "Escrevendo sugestão…" : "Sugerir textos em branco com IA"}
            </Botao>
          </div>
        </form>
      )}
      {/* key: recarrega os campos quando a sugestão da IA chega */}
      <form onSubmit={acao} className="flex flex-col gap-4" key={campos.map((c) => c.valor).join("|")}>
        <input type="hidden" name="documentoId" value={documentoId} />
        <Retorno estado={estado} />
        {campos.map((c) => (
          <AreaTexto
            key={c.chave}
            name={c.chave}
            rotulo={c.rotulo}
            opcional
            defaultValue={c.valor}
            rows={4}
            ajuda={c.ia ? "Sugerido pela IA. Revise e ajuste antes de aprovar." : undefined}
            className={c.ia ? "border-info bg-info-sutil/40" : undefined}
          />
        ))}
        <div>
          <Botao type="submit" disabled={pendente}>
            {pendente ? "Salvando…" : "Salvar textos"}
          </Botao>
        </div>
      </form>
    </div>
  );
}

export function BotaoAprovar({ documentoId, aprovar, bloqueado }: { documentoId: string; aprovar: boolean; bloqueado?: boolean }) {
  const [estado, acao, pendente] = useAcao<EstadoForm>(aprovarDocumentoAcao, {});
  return (
    <form onSubmit={acao} className="flex flex-col gap-2">
      <input type="hidden" name="documentoId" value={documentoId} />
      <input type="hidden" name="aprovar" value={aprovar ? "1" : "0"} />
      <Retorno estado={estado} />
      <div>
        <Botao type="submit" variante={aprovar ? "primario" : "secundario"} disabled={pendente || bloqueado}>
          {pendente ? "Salvando…" : aprovar ? "Aprovar documento" : "Reabrir para edição"}
        </Botao>
      </div>
    </form>
  );
}

/**
 * Copia o documento com formatação (HTML) para colar no editor de documentos do SUAP.
 * Sem suporte a ClipboardItem, copia o texto simples.
 */
export function CopiarParaSuap({ html, texto }: { html: string; texto: string }) {
  const [msg, setMsg] = useState("");
  async function copiar() {
    try {
      if (typeof ClipboardItem !== "undefined" && navigator.clipboard.write) {
        await navigator.clipboard.write([
          new ClipboardItem({ "text/html": new Blob([html], { type: "text/html" }), "text/plain": new Blob([texto], { type: "text/plain" }) }),
        ]);
      } else await navigator.clipboard.writeText(texto);
      setMsg("Copiado. No SUAP, abra o documento eletrônico e cole com Ctrl+V.");
    } catch {
      setMsg("Não consegui copiar. Selecione o texto do documento abaixo e copie com Ctrl+C.");
    }
  }
  return (
    <div className="flex flex-col gap-2">
      <div>
        <Botao variante="secundario" onClick={copiar}>
          <Copy aria-hidden className="size-4" /> Copiar para o SUAP
        </Botao>
      </div>
      <p aria-live="polite" className="text-sm text-texto-suave">
        {msg}
      </p>
    </div>
  );
}

export function BotaoImprimir({ href }: { href: string }) {
  return (
    <a href={href} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center gap-2 rounded-md border border-borda-controle/60 bg-superficie px-4 py-2 text-[0.9375rem] font-medium text-texto no-underline hover:bg-bg-sutil">
      <Printer aria-hidden className="size-4" /> Imprimir ou salvar em PDF
      <span className="sr-only"> (abre em nova aba)</span>
    </a>
  );
}
