"use client";

import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Camera, Check, CheckCircle2, Copy, MapPin, Search, Share2, TriangleAlert, WifiOff, X } from "lucide-react";
import { cn } from "@/core/util";
import { IconeNome } from "@/ui/icones";
import { Aviso } from "@/ui/components/aviso";
import { Botao, BotaoLink } from "@/ui/components/botao";
import { comprimirFoto } from "./fotos";
import { guardarPendente, lembrarAviso, type ResultadoEnvio } from "./fila-offline";

export interface OpcaoLocal {
  id: string;
  codigo: string;
  nome: string;
  caminho: string;
  bloco: string;
}

export interface OpcaoCategoria {
  id: string;
  nome: string;
  icone: string;
  ajuda: string | null;
}

interface Parecido {
  id: string;
  protocolo: string;
  descricao: string | null;
  criadoEm: string;
  reforcos: number;
}

type Resultado =
  | { tipo: "enviado"; r: ResultadoEnvio }
  | { tipo: "reforco"; protocolo: string }
  | { tipo: "guardado" };

const MAX_FOTOS = 3;

/** Placa do local: repete o visual da placa física onde está o QR code. */
function PlacaLocal({ local, onTrocar }: { local: OpcaoLocal; onTrocar: () => void }) {
  return (
    <div className="flex items-stretch overflow-hidden rounded-lg border border-borda-controle bg-superficie">
      <div className="w-2 shrink-0 bg-ifg-verde" aria-hidden />
      <div className="flex flex-1 flex-wrap items-center justify-between gap-3 p-4">
        <div className="min-w-0">
          <p className="text-sm text-texto-suave">{local.caminho.split(" › ").slice(0, -1).join(" › ") || "Câmpus"}</p>
          <p className="text-xl leading-tight font-semibold">{local.nome}</p>
          <p className="mt-1 text-sm font-semibold text-texto-suave tabular-nums">{local.codigo}</p>
        </div>
        <button type="button" onClick={onTrocar} className="min-h-11 rounded-md px-3 font-semibold text-link underline underline-offset-4 hover:bg-bg-sutil">
          Não é este local
        </button>
      </div>
    </div>
  );
}

function EscolherLocal({
  locais,
  onEscolher,
  onTextoLivre,
  textoLivre,
}: {
  locais: OpcaoLocal[];
  onEscolher: (l: OpcaoLocal) => void;
  onTextoLivre: (t: string) => void;
  textoLivre: string;
}) {
  const [busca, setBusca] = useState("");
  const [naoAchei, setNaoAchei] = useState(textoLivre !== "");
  const idBusca = useId();
  const normal = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const filtrados = useMemo(() => {
    const q = normal(busca.trim());
    return q ? locais.filter((l) => normal(`${l.caminho} ${l.codigo}`).includes(q)).slice(0, 30) : [];
  }, [busca, locais]);
  const porBloco = useMemo(() => {
    const m = new Map<string, OpcaoLocal[]>();
    for (const l of locais) m.set(l.bloco, [...(m.get(l.bloco) ?? []), l]);
    return [...m.entries()];
  }, [locais]);

  return (
    <div className="flex flex-col gap-3">
      <div className="relative">
        <label htmlFor={idBusca} className="sr-only">
          Buscar local
        </label>
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-texto-suave" />
        <input
          id={idBusca}
          type="search"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Busque: sala 201, banheiro, biblioteca…"
          className="min-h-12 w-full rounded-md border border-borda-controle bg-superficie pr-3 pl-10 text-base"
          autoComplete="off"
        />
      </div>
      {busca.trim() !== "" && (
        <ul className="flex flex-col divide-y divide-borda rounded-md border border-borda bg-superficie" aria-label="Locais encontrados">
          {filtrados.map((l) => (
            <li key={l.id}>
              <button type="button" onClick={() => onEscolher(l)} className="flex min-h-12 w-full flex-col items-start px-4 py-2 text-left hover:bg-bg-sutil">
                <span className="font-semibold">{l.nome}</span>
                <span className="text-sm text-texto-suave">{l.caminho}</span>
              </button>
            </li>
          ))}
          {filtrados.length === 0 && <li className="px-4 py-3 text-texto-suave">Nenhum local com esse nome. Tente outra palavra ou escolha na lista abaixo.</li>}
        </ul>
      )}
      {busca.trim() === "" && (
        <div className="flex flex-col gap-2">
          {porBloco.map(([bloco, itens]) => (
            <details key={bloco} className="group rounded-md border border-borda bg-superficie">
              <summary className="flex min-h-12 cursor-pointer items-center justify-between px-4 font-semibold">
                {bloco}
                <span aria-hidden className="text-texto-suave transition-transform group-open:rotate-90">›</span>
              </summary>
              <ul className="divide-y divide-borda border-t border-borda">
                {itens.map((l) => (
                  <li key={l.id}>
                    <button type="button" onClick={() => onEscolher(l)} className="flex min-h-12 w-full flex-col items-start px-4 py-2 text-left hover:bg-bg-sutil">
                      <span>{l.nome}</span>
                      <span className="text-sm text-texto-suave">{l.caminho.split(" › ").slice(1, -1).join(" › ")}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </details>
          ))}
        </div>
      )}
      {!naoAchei ? (
        <button type="button" onClick={() => setNaoAchei(true)} className="min-h-11 self-start font-semibold text-link underline underline-offset-4">
          Não achei o local na lista
        </button>
      ) : (
        <div className="flex flex-col gap-1">
          <label htmlFor="localTexto" className="font-semibold">
            Descreva onde fica
          </label>
          <input
            id="localTexto"
            value={textoLivre}
            onChange={(e) => onTextoLivre(e.target.value)}
            maxLength={150}
            placeholder="Ex.: corredor entre o Bloco B e a cantina"
            className="min-h-12 rounded-md border border-borda-controle bg-superficie px-3"
          />
        </div>
      )}
    </div>
  );
}

export function FormularioAviso({
  locais,
  categorias,
  localInicial,
  origem,
}: {
  locais: OpcaoLocal[];
  categorias: OpcaoCategoria[];
  localInicial: OpcaoLocal | null;
  origem: "QRCODE" | "LINK";
}) {
  const [local, setLocal] = useState<OpcaoLocal | null>(localInicial);
  const [trocandoLocal, setTrocandoLocal] = useState(!localInicial);
  const [localTexto, setLocalTexto] = useState("");
  const [categoriaId, setCategoriaId] = useState<string | null>(null);
  const [descricao, setDescricao] = useState("");
  const [fotos, setFotos] = useState<{ arquivo: File; url: string }[]>([]);
  const [urgente, setUrgente] = useState(false);
  const [parecidos, setParecidos] = useState<Parecido[]>([]);
  const [ignorarParecidos, setIgnorarParecidos] = useState(false);
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [verificacao, setVerificacao] = useState<{ pergunta: string; token: string } | null>(null);
  const [respostaVerificacao, setRespostaVerificacao] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  const resultadoRef = useRef<HTMLHeadingElement>(null);
  const idEnvio = useRef<string>("");

  // Procura avisos abertos no mesmo local e categoria
  useEffect(() => {
    setParecidos([]);
    setIgnorarParecidos(false);
    if (!local || !categoriaId) return;
    const ctrl = new AbortController();
    fetch(`/api/manutencao/avisos/similares?local=${local.id}&categoria=${categoriaId}`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : []))
      .then(setParecidos)
      .catch(() => {});
    return () => ctrl.abort();
  }, [local, categoriaId]);

  useEffect(() => {
    if (resultado) resultadoRef.current?.focus();
  }, [resultado]);

  useEffect(() => () => fotos.forEach((f) => URL.revokeObjectURL(f.url)), [fotos]);

  async function adicionarFotos(lista: FileList | null) {
    if (!lista) return;
    const novas = Array.from(lista).slice(0, MAX_FOTOS - fotos.length);
    const comprimidas = await Promise.all(novas.map((f) => comprimirFoto(f)));
    setFotos((f) => [...f, ...comprimidas.map((arquivo) => ({ arquivo, url: URL.createObjectURL(arquivo) }))]);
    setErros((e) => ({ ...e, descricao: "" }));
  }

  async function reforcar(p: Parecido) {
    setEnviando(true);
    try {
      const r = await fetch("/api/manutencao/avisos/reforco", { method: "POST", body: JSON.stringify({ chamadoId: p.id }), headers: { "Content-Type": "application/json" } });
      if (r.ok) setResultado({ tipo: "reforco", protocolo: p.protocolo });
      else setErroGeral((await r.json()).erro ?? "Não foi possível confirmar agora.");
    } catch {
      setErroGeral("Sem conexão. Tente de novo quando a internet voltar.");
    } finally {
      setEnviando(false);
    }
  }

  function validar(): Record<string, string> {
    const e: Record<string, string> = {};
    if (!local && !localTexto.trim()) e.localId = "Diga onde está o problema: escolha o local ou descreva onde fica.";
    if (!categoriaId) e.categoriaId = "Escolha o tipo do problema.";
    if (!descricao.trim() && fotos.length === 0) e.descricao = "Conte em poucas palavras o que aconteceu ou tire uma foto.";
    return e;
  }

  async function enviar(ev: React.FormEvent) {
    ev.preventDefault();
    setErroGeral(null);
    const e = validar();
    setErros(e);
    if (Object.keys(e).length) {
      const primeiro = Object.keys(e)[0];
      formRef.current?.querySelector<HTMLElement>(`[data-campo="${primeiro}"]`)?.focus();
      return;
    }
    idEnvio.current ||= crypto.randomUUID();
    const campos: Record<string, string> = {
      localId: local?.id ?? "",
      localTexto: local ? "" : localTexto,
      categoriaId: categoriaId!,
      descricao,
      urgente: urgente ? "true" : "false",
      nome: (formRef.current?.elements.namedItem("nome") as HTMLInputElement)?.value ?? "",
      contato: (formRef.current?.elements.namedItem("contato") as HTMLInputElement)?.value ?? "",
      site: (formRef.current?.elements.namedItem("site") as HTMLInputElement)?.value ?? "",
      origem,
    };
    if (verificacao) {
      campos.desafioToken = verificacao.token;
      campos.desafioResposta = respostaVerificacao;
    }
    const f = new FormData();
    for (const [k, v] of Object.entries(campos)) f.append(k, v);
    f.append("idEnvio", idEnvio.current);
    fotos.forEach((x) => f.append("fotos", x.arquivo));

    const guardar = async () => {
      await guardarPendente({
        idEnvio: idEnvio.current,
        campos,
        fotos: fotos.map((x) => ({ nome: x.arquivo.name, tipo: x.arquivo.type, dados: x.arquivo })),
        criadoEm: Date.now(),
      });
      setResultado({ tipo: "guardado" });
    };

    setEnviando(true);
    try {
      if (!navigator.onLine) return await guardar();
      const r = await fetch("/api/manutencao/avisos", { method: "POST", body: f });
      const dados = await r.json().catch(() => ({}));
      if (r.status === 201) {
        lembrarAviso(dados);
        setResultado({ tipo: "enviado", r: dados });
      } else if (r.status === 428) {
        setVerificacao(dados.verificacao);
        setRespostaVerificacao("");
        setErroGeral(verificacao ? "A resposta da conta não confere. Tente esta nova." : "Para continuar, responda a pergunta de verificação abaixo.");
      } else if (r.status === 422) {
        setErros(dados.erros ?? {});
        setErroGeral("Confira os campos marcados.");
      } else {
        setErroGeral(dados.erro ?? "Não conseguimos enviar agora. Tente de novo em alguns minutos.");
      }
    } catch {
      await guardar(); // falha de rede: guarda para enviar depois
    } finally {
      setEnviando(false);
    }
  }

  if (resultado) return <TelaResultado resultado={resultado} tituloRef={resultadoRef} />;

  const mostrarParecidos = parecidos.length > 0 && !ignorarParecidos;

  return (
    <form ref={formRef} onSubmit={enviar} noValidate className="flex flex-col gap-8 pb-28">
      {erroGeral && <Aviso tipo="erro">{erroGeral}</Aviso>}

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-3 flex items-center gap-2 text-lg font-semibold">
          <MapPin aria-hidden className="size-5 text-primaria" /> Onde?
        </legend>
        {local && !trocandoLocal ? (
          <PlacaLocal local={local} onTrocar={() => setTrocandoLocal(true)} />
        ) : (
          <div data-campo="localId" tabIndex={-1}>
            <EscolherLocal
              locais={locais}
              textoLivre={localTexto}
              onTextoLivre={(t) => {
                setLocalTexto(t);
                setLocal(null);
              }}
              onEscolher={(l) => {
                setLocal(l);
                setLocalTexto("");
                setTrocandoLocal(false);
                setErros((e) => ({ ...e, localId: "" }));
              }}
            />
          </div>
        )}
        {erros.localId && (
          <p className="text-sm font-semibold text-perigo" role="alert">
            {erros.localId}
          </p>
        )}
      </fieldset>

      <fieldset>
        <legend className="mb-3 text-lg font-semibold">O que aconteceu?</legend>
        <div role="radiogroup" aria-label="Tipo do problema" data-campo="categoriaId" tabIndex={-1} className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {categorias.map((c) => {
            const marcado = categoriaId === c.id;
            return (
              <button
                key={c.id}
                type="button"
                role="radio"
                aria-checked={marcado}
                onClick={() => {
                  setCategoriaId(c.id);
                  setErros((e) => ({ ...e, categoriaId: "" }));
                }}
                className={cn(
                  "relative flex min-h-24 flex-col items-center justify-center gap-2 rounded-lg border p-3 text-center font-semibold transition-colors",
                  marcado ? "border-primaria bg-primaria-sutil text-primaria" : "border-borda bg-superficie hover:border-primaria",
                )}
              >
                {marcado && <Check aria-hidden className="absolute top-2 right-2 size-4" />}
                <IconeNome nome={c.icone} aria-hidden className="size-8" strokeWidth={1.75} />
                <span className="leading-tight">{c.nome}</span>
              </button>
            );
          })}
        </div>
        {categoriaId && <p className="mt-2 text-sm text-texto-suave">Ex.: {categorias.find((c) => c.id === categoriaId)?.ajuda}</p>}
        {erros.categoriaId && (
          <p className="mt-2 text-sm font-semibold text-perigo" role="alert">
            {erros.categoriaId}
          </p>
        )}
      </fieldset>

      {mostrarParecidos && (
        <section aria-live="polite" className="rounded-lg border border-info bg-info-sutil p-4 text-info">
          <h2 className="font-semibold">Já recebemos um aviso parecido</h2>
          <p className="text-sm">Quer apenas confirmar que o problema continua? Isso ajuda a equipe a priorizar.</p>
          <ul className="mt-3 flex flex-col gap-2">
            {parecidos.map((p) => (
              <li key={p.id} className="rounded-md bg-superficie p-3 text-texto">
                <p className="text-sm text-texto-suave">
                  {p.protocolo} · avisado em {new Date(p.criadoEm).toLocaleDateString("pt-BR")}
                  {p.reforcos > 0 && ` · confirmado por mais ${p.reforcos}`}
                </p>
                {p.descricao && <p className="mt-1">“{p.descricao}”</p>}
                <Botao onClick={() => reforcar(p)} disabled={enviando} className="mt-2">
                  Sim, o problema continua
                </Botao>
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => setIgnorarParecidos(true)} className="mt-3 min-h-11 font-semibold underline underline-offset-4">
            Não, é outro problema
          </button>
        </section>
      )}

      {!mostrarParecidos && (
        <>
          <fieldset className="flex flex-col gap-4">
            <legend className="mb-3 text-lg font-semibold">Conte o que viu</legend>
            <div className="flex flex-col gap-1">
              <label htmlFor="descricao" className="font-semibold">
                Descrição <span className="font-normal text-texto-suave">(pode deixar em branco se enviar foto)</span>
              </label>
              <textarea
                id="descricao"
                data-campo="descricao"
                value={descricao}
                onChange={(e) => setDescricao(e.target.value)}
                maxLength={1000}
                rows={3}
                placeholder="Ex.: a torneira da pia do meio não para de pingar"
                aria-invalid={erros.descricao ? true : undefined}
                aria-describedby={erros.descricao ? "erro-descricao" : undefined}
                className="min-h-24 rounded-md border border-borda-controle bg-superficie px-3 py-2 aria-[invalid=true]:border-perigo"
              />
              {erros.descricao && (
                <p id="erro-descricao" className="text-sm font-semibold text-perigo" role="alert">
                  {erros.descricao}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <span className="font-semibold">
                Fotos <span className="font-normal text-texto-suave">(até {MAX_FOTOS}, opcional)</span>
              </span>
              <div className="flex flex-wrap gap-2">
                {fotos.map((f, i) => (
                  <div key={f.url} className="relative">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={f.url} alt={`Foto ${i + 1} anexada`} className="size-24 rounded-md border border-borda object-cover" />
                    <button
                      type="button"
                      onClick={() => setFotos((l) => l.filter((x) => x !== f))}
                      className="absolute -top-2 -right-2 flex size-11 items-center justify-center"
                    >
                      <span className="flex size-7 items-center justify-center rounded-full bg-cinza-900 text-white">
                        <X aria-hidden className="size-4" />
                      </span>
                      <span className="sr-only">Remover foto {i + 1}</span>
                    </button>
                  </div>
                ))}
                {fotos.length < MAX_FOTOS && (
                  <label className="flex size-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-md border-2 border-dashed border-primaria text-sm font-semibold text-primaria hover:bg-primaria-sutil focus-within:outline-3 focus-within:outline-foco">
                    <Camera aria-hidden className="size-7" />
                    {fotos.length ? "Mais uma" : "Tirar foto"}
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      multiple
                      className="sr-only"
                      onChange={(e) => {
                        adicionarFotos(e.target.files);
                        e.target.value = "";
                      }}
                    />
                  </label>
                )}
              </div>
            </div>

            <label
              className={cn(
                "flex min-h-14 cursor-pointer items-start gap-3 rounded-lg border p-3",
                urgente ? "border-perigo bg-perigo-sutil text-perigo" : "border-borda",
              )}
            >
              <input type="checkbox" checked={urgente} onChange={(e) => setUrgente(e.target.checked)} className="mt-0.5 size-6 shrink-0 accent-[var(--color-vermelho-700)]" />
              <span>
                <span className="flex items-center gap-1 font-semibold">
                  <TriangleAlert aria-hidden className="size-5" /> É urgente ou há risco
                </span>
                <span className="block text-sm">Fio exposto, vazamento grande, algo que pode machucar alguém.</span>
              </span>
            </label>
          </fieldset>

          <details className="rounded-lg border border-borda bg-superficie">
            <summary className="flex min-h-12 cursor-pointer items-center px-4 font-semibold">Quer que a equipe fale com você? (opcional)</summary>
            <div className="flex flex-col gap-4 border-t border-borda p-4">
              <p className="text-sm text-texto-suave">Só a equipe da Gerência de Administração vê estes dados. Use se quiser receber um retorno.</p>
              <div className="flex flex-col gap-1">
                <label htmlFor="nome" className="font-semibold">
                  Seu nome
                </label>
                <input id="nome" name="nome" autoComplete="name" maxLength={120} className="min-h-12 rounded-md border border-borda-controle bg-superficie px-3" />
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="contato" className="font-semibold">
                  E-mail ou telefone
                </label>
                <input id="contato" name="contato" autoComplete="email" maxLength={120} className="min-h-12 rounded-md border border-borda-controle bg-superficie px-3" />
              </div>
            </div>
          </details>

          {/* Campo-isca para robôs (fica escondido de pessoas e de leitores de tela) */}
          <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
            <label htmlFor="site">Não preencha este campo</label>
            <input id="site" name="site" tabIndex={-1} autoComplete="off" />
          </div>

          {verificacao && (
            <div className="flex flex-col gap-1 rounded-lg border border-alerta bg-alerta-sutil p-4">
              <label htmlFor="verificacao" className="font-semibold text-alerta">
                Verificação: {verificacao.pergunta}
              </label>
              <input
                id="verificacao"
                inputMode="numeric"
                value={respostaVerificacao}
                onChange={(e) => setRespostaVerificacao(e.target.value)}
                className="min-h-12 max-w-32 rounded-md border border-borda-controle bg-superficie px-3"
              />
            </div>
          )}

          <p className="text-sm text-texto-suave">
            Usamos estas informações só para resolver o problema. Fotos têm a localização removida.{" "}
            <Link href="/privacidade">Como tratamos seus dados</Link>.
          </p>

          <div className="fixed inset-x-0 bottom-0 z-20 border-t border-borda bg-superficie/95 p-3 backdrop-blur">
            <div className="mx-auto max-w-3xl">
              <Botao type="submit" tamanho="lg" disabled={enviando} className="w-full">
                {enviando ? "Enviando…" : "Enviar aviso"}
              </Botao>
            </div>
          </div>
        </>
      )}
    </form>
  );
}

function TelaResultado({ resultado, tituloRef }: { resultado: Resultado; tituloRef: React.RefObject<HTMLHeadingElement | null> }) {
  const [copiado, setCopiado] = useState(false);
  if (resultado.tipo === "guardado") {
    return (
      <section className="flex flex-col gap-4">
        <WifiOff aria-hidden className="size-12 text-alerta" />
        <h1 ref={tituloRef} tabIndex={-1} className="text-[1.75rem] font-semibold">
          Sem internet agora. Seu aviso ficou guardado.
        </h1>
        <p className="text-texto-suave">
          Ele será enviado sozinho quando a conexão voltar, desde que você abra esta página de novo neste aparelho. O número de protocolo aparece depois do envio.
        </p>
        <BotaoLink href="/" variante="secundario">
          Voltar ao início
        </BotaoLink>
      </section>
    );
  }
  const protocolo = resultado.tipo === "enviado" ? resultado.r.protocolo : resultado.protocolo;
  const link = resultado.tipo === "enviado" ? `/acompanhar/${protocolo}?chave=${resultado.r.chave}` : `/acompanhar/${protocolo}`;
  const urlCompleta = typeof window !== "undefined" ? `${window.location.origin}${link}` : link;
  return (
    <section className="flex flex-col gap-5">
      <CheckCircle2 aria-hidden className="size-14 text-primaria" />
      <h1 ref={tituloRef} tabIndex={-1} className="text-[1.75rem] leading-tight font-semibold">
        {resultado.tipo === "enviado" ? "Aviso enviado. Obrigado!" : "Obrigado por confirmar!"}
      </h1>
      <p className="text-lg text-texto-suave">
        {resultado.tipo === "enviado"
          ? "A equipe da Gerência de Administração já recebeu. Guarde o número abaixo para acompanhar."
          : "Registramos que o problema continua. Você pode acompanhar pelo mesmo protocolo."}
      </p>
      <div className="flex items-stretch overflow-hidden rounded-lg border border-primaria">
        <div className="w-2 bg-ifg-verde" aria-hidden />
        <div className="flex-1 p-4">
          <p className="text-sm text-texto-suave">Número do protocolo</p>
          <p className="text-[2rem] leading-tight font-semibold tracking-tight tabular-nums">{protocolo}</p>
        </div>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <BotaoLink href={link} tamanho="lg">
          Acompanhar meu aviso
        </BotaoLink>
        <Botao
          variante="secundario"
          tamanho="lg"
          onClick={async () => {
            if (navigator.share) await navigator.share({ title: `Aviso ${protocolo}`, url: urlCompleta }).catch(() => {});
            else {
              await navigator.clipboard.writeText(urlCompleta);
              setCopiado(true);
            }
          }}
        >
          {typeof navigator !== "undefined" && "share" in navigator ? <Share2 aria-hidden className="size-5" /> : <Copy aria-hidden className="size-5" />}
          {copiado ? "Link copiado" : "Guardar o link"}
        </Botao>
      </div>
      <p aria-live="polite" className="sr-only">
        {copiado ? "Link copiado" : ""}
      </p>
      <p className="text-texto-suave">
        Este aparelho também lembra do aviso em <Link href="/acompanhar">Acompanhar</Link>.
      </p>
      <Link href="/avisar" className="font-semibold">
        Avisar outro problema
      </Link>
    </section>
  );
}
