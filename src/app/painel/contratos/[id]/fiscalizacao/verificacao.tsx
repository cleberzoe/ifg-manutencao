"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { upload } from "@vercel/blob/client";
import { Sparkles } from "lucide-react";
import { useAcao } from "@/ui/usar-acao";
import { Botao } from "@/ui/components/botao";
import { Aviso } from "@/ui/components/aviso";
import type { EstadoForm } from "@/core/acoes";
import { cn } from "@/core/util";
import { anexarVerificacaoAcao, conferirVerificacaoAcao, salvarRespostasAcao } from "../../acoes-documentos";

const CHAVE_AVISO = "ifg-aviso-ia-verificacao";
const mb = (n: number) => `${Math.round(n / 1024 / 1024)} MB`;

/**
 * Envio dos documentos do mês (certidões, guias, folha). Um arquivo por vez; com IA, cada um é
 * conferido logo depois do envio, com o progresso na tela.
 */
export function EnvioVerificacao({ fiscalizacaoId, ia, envioDireto, limite }: { fiscalizacaoId: string; ia: boolean; envioDireto: boolean; limite: number }) {
  const router = useRouter();
  const id = useId();
  const entrada = useRef<HTMLInputElement>(null);
  const [progresso, setProgresso] = useState("");
  const [msgs, setMsgs] = useState<{ tipo: "sucesso" | "alerta" | "erro"; texto: string }[]>([]);
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState(false);
  useEffect(() => {
    if (ia && !localStorage.getItem(CHAVE_AVISO)) setAviso(true);
  }, [ia]);

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const arquivos = Array.from(entrada.current?.files ?? []);
    if (!arquivos.length) {
      setMsgs([{ tipo: "erro", texto: "Escolha pelo menos um arquivo." }]);
      entrada.current?.focus();
      return;
    }
    setEnviando(true);
    const novas: typeof msgs = [];
    for (const [i, f] of arquivos.entries()) {
      try {
        setProgresso(`Enviando ${i + 1} de ${arquivos.length}: ${f.name}…`);
        const fd = new FormData();
        fd.set("fiscalizacaoId", fiscalizacaoId);
        if (envioDireto) {
          const nome = f.name.replace(/[^\w.-]+/g, "-").slice(-80) || "documento";
          const b = await upload(`contratos/verificacao/${new Date().toISOString().slice(0, 7)}/${nome}`, f, {
            access: "private",
            handleUploadUrl: "/api/contratos/notas/envio",
            clientPayload: fiscalizacaoId,
          });
          fd.set("arquivoChave", b.pathname);
          fd.set("arquivoNome", f.name);
        } else {
          if (f.size > limite) throw new Error(`${f.name} passa de ${mb(limite)}.`);
          fd.set("arquivo", f);
        }
        const r = await anexarVerificacaoAcao(fd);
        if (r.erro || !r.anexoId) throw new Error(`${f.name}: ${r.erro ?? "não consegui enviar"}`);
        if (ia) {
          setProgresso(`Conferindo com IA ${i + 1} de ${arquivos.length}: ${f.name}…`);
          const c = await conferirVerificacaoAcao(r.anexoId);
          novas.push(
            c.erro
              ? { tipo: "alerta", texto: `${f.name}: ${c.erro}` }
              : { tipo: "sucesso", texto: `${f.name}: ${c.itens ? `${c.itens} ${c.itens === 1 ? "item com sugestão" : "itens com sugestão"}` : "nenhum item pôde ser conferido com este documento"}.` },
          );
        } else novas.push({ tipo: "sucesso", texto: `${f.name}: enviado.` });
      } catch (err) {
        novas.push({ tipo: "erro", texto: err instanceof Error ? err.message : `${f.name}: não consegui enviar.` });
      }
      setMsgs([...novas]);
    }
    setProgresso("");
    setEnviando(false);
    if (entrada.current) entrada.current.value = "";
    router.refresh();
  }

  return (
    <form onSubmit={enviar} className="flex flex-col gap-4">
      {aviso && (
        <Aviso tipo="info" titulo="O que vai para a IA">
          <p>
            Cada documento enviado aqui é lido pela IA (Claude, da Anthropic) para sugerir as respostas. Folhas de pagamento e comprovantes podem ter CPF e salário
            de empregados: prefira enviar guias, certidões e resumos. A IA não guarda os arquivos, e o sistema mascara CPFs nas sugestões. Quem decide cada resposta é
            você.
          </p>
          <button
            type="button"
            className="mt-2 font-medium underline"
            onClick={() => {
              localStorage.setItem(CHAVE_AVISO, "1");
              setAviso(false);
            }}
          >
            Entendi
          </button>
        </Aviso>
      )}
      <div className="flex flex-col gap-1">
        <label htmlFor={id} className="text-[0.9375rem] font-medium">
          Documentos do mês
        </label>
        <p id={`${id}-ajuda`} className="text-sm text-texto-suave">
          PDF ou foto: certidões, SICAF, guias e comprovantes de FGTS e INSS, folha, vale-transporte e alimentação.
        </p>
        <input
          ref={entrada}
          id={id}
          type="file"
          multiple
          accept="application/pdf,image/jpeg,image/png,image/webp"
          aria-describedby={`${id}-ajuda`}
          className="min-h-11 rounded-md border border-borda-controle bg-superficie px-3 py-2"
        />
      </div>
      <div>
        <Botao type="submit" disabled={enviando}>
          {enviando ? "Enviando…" : ia ? "Enviar e conferir com IA" : "Enviar documentos"}
        </Botao>
      </div>
      <p aria-live="polite" className="text-sm">
        {progresso}
      </p>
      {msgs.map((m, i) => (
        <Aviso key={i} tipo={m.tipo}>
          {m.texto}
        </Aviso>
      ))}
    </form>
  );
}

export function BotaoConferir({ anexoId, nome }: { anexoId: string; nome: string }) {
  const router = useRouter();
  const [msg, setMsg] = useState("");
  const [pendente, iniciar] = useTransition();
  return (
    <span className="inline-flex flex-col">
      <Botao
        variante="fantasma"
        disabled={pendente}
        onClick={() =>
          iniciar(async () => {
            const r = await conferirVerificacaoAcao(anexoId);
            setMsg(r.erro ?? `${r.itens ?? 0} ${r.itens === 1 ? "item com sugestão" : "itens com sugestão"}.`);
            router.refresh();
          })
        }
      >
        <Sparkles aria-hidden className="size-4" />
        {pendente ? "Conferindo…" : "Conferir com IA"}
        <span className="sr-only"> {nome}</span>
      </Botao>
      <span aria-live="polite" className="text-sm text-texto-suave">
        {msg}
      </span>
    </span>
  );
}

export interface ItemLista {
  id: string;
  ordem: number;
  pergunta: string;
  documento: string | null;
  obrigatorio: boolean;
  sugestao: string | null;
  sugestaoObservacao: string | null;
  fonte: { nome: string; href: string; pagina: number; trecho: string } | null;
  resposta: string | null;
  observacao: string | null;
}

const OPCOES = [
  ["CONFORME", "Conforme"],
  ["NAO_CONFORME", "Não conforme"],
  ["NAO_SE_APLICA", "Não se aplica"],
  ["", "A verificar"],
] as const;
const ROTULO: Record<string, string> = Object.fromEntries(OPCOES);

export function FormularioLista({ fiscalizacaoId, itens, aberta }: { fiscalizacaoId: string; itens: ItemLista[]; aberta: boolean }) {
  const [estado, acao, pendente] = useAcao<EstadoForm>(salvarRespostasAcao, {});
  const [valores, setValores] = useState<Record<string, string>>(() => Object.fromEntries(itens.map((i) => [i.id, i.resposta ?? ""])));
  const semResposta = itens.filter((i) => i.sugestao && !valores[i.id]);
  const e = estado.erros ?? {};
  return (
    <form onSubmit={acao} className="flex flex-col gap-5" key={itens.map((i) => `${i.resposta}${i.observacao}${i.sugestao}`).join("|")}>
      <input type="hidden" name="fiscalizacaoId" value={fiscalizacaoId} />
      {estado.erro && <Aviso tipo="erro">{estado.erro}</Aviso>}
      {estado.ok && estado.mensagem && <Aviso tipo="sucesso">{estado.mensagem}</Aviso>}
      {aberta && semResposta.length > 0 && (
        <div>
          <Botao variante="secundario" onClick={() => setValores((v) => ({ ...v, ...Object.fromEntries(semResposta.map((i) => [i.id, i.sugestao!])) }))}>
            <Sparkles aria-hidden className="size-4" /> Usar as sugestões da IA nos {semResposta.length} itens sem resposta
          </Botao>
          <p className="mt-1 text-sm text-texto-suave">Confira cada uma antes de salvar.</p>
        </div>
      )}
      <ol className="flex flex-col gap-4">
        {itens.map((i) => (
          <li key={i.id} className="rounded-lg border border-borda p-4">
            <input type="hidden" name="item" value={i.id} />
            <fieldset disabled={!aberta}>
              <legend className="font-medium">
                {i.ordem}. {i.pergunta}
                {!i.obrigatorio && <span className="font-normal text-texto-suave"> (opcional)</span>}
              </legend>
              {i.documento && <p className="mt-1 text-sm text-texto-suave">Documento esperado: {i.documento}</p>}
              <div className={cn("mt-3 rounded-md border-l-[3px] px-3 py-2 text-sm", i.sugestao ? "border-info bg-info-sutil" : "border-borda bg-bg-sutil")}>
                {i.sugestao && i.fonte ? (
                  <>
                    <p>
                      <span className="font-medium">Sugestão da IA: {ROTULO[i.sugestao]}.</span> {i.sugestaoObservacao}
                    </p>
                    <p className="mt-1">
                      Fonte:{" "}
                      <a href={`${i.fonte.href}#page=${i.fonte.pagina}`} target="_blank" rel="noopener">
                        {i.fonte.nome}, página {i.fonte.pagina}
                        <span className="sr-only"> (abre em nova aba)</span>
                      </a>
                      . <q>{i.fonte.trecho}</q>
                    </p>
                  </>
                ) : (
                  <p className="text-texto-suave">Sem sugestão com fonte: a verificar pelo fiscal.</p>
                )}
              </div>
              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
                {OPCOES.map(([valor, rotulo]) => (
                  <label key={valor} className="flex min-h-11 items-center gap-2">
                    <input
                      type="radio"
                      name={`resposta-${i.id}`}
                      value={valor}
                      checked={(valores[i.id] ?? "") === valor}
                      onChange={() => setValores((v) => ({ ...v, [i.id]: valor }))}
                      className="size-5"
                    />
                    {rotulo}
                  </label>
                ))}
              </div>
              <label className="mt-2 flex flex-col gap-1">
                <span className="text-sm font-medium">
                  Observação{valores[i.id] === "NAO_CONFORME" ? "" : <span className="font-normal text-texto-suave"> (opcional)</span>}
                </span>
                <textarea
                  name={`obs-${i.id}`}
                  defaultValue={i.observacao ?? ""}
                  rows={2}
                  aria-invalid={e[`obs-${i.id}`] ? true : undefined}
                  aria-describedby={e[`obs-${i.id}`] ? `erro-${i.id}` : undefined}
                  className="w-full rounded-md border border-borda-controle bg-superficie px-3 py-2 aria-[invalid=true]:border-2 aria-[invalid=true]:border-perigo"
                />
                {e[`obs-${i.id}`] && (
                  <span id={`erro-${i.id}`} className="text-sm font-medium text-perigo">
                    {e[`obs-${i.id}`]}
                  </span>
                )}
              </label>
            </fieldset>
          </li>
        ))}
      </ol>
      {aberta && (
        <div>
          <Botao type="submit" disabled={pendente}>
            {pendente ? "Salvando…" : "Salvar respostas"}
          </Botao>
        </div>
      )}
    </form>
  );
}
