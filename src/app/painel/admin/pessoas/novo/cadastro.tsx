"use client";

import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { RefreshCw, Search } from "lucide-react";
import { formatarDataHora } from "@/core/util";
import { Aviso } from "@/ui/components/aviso";
import { Botao } from "@/ui/components/botao";
import { Campo, Selecao } from "@/ui/components/campo";
import type { PessoaEncontrada, ResultadoBusca } from "@/core/servidores/suap-copia";
import { buscarNoSuapAcao } from "../acoes";
import { FormularioPessoa, type DadosPessoa, type GrupoPapeis } from "../formulario";

interface Props {
  suap: { ligado: boolean; unidades: { sigla: string; nome: string }[]; campus: string | null };
  /** Câmpus que a extensão acabou de trazer: a lista já abre na tela. */
  trazido?: string;
  setores: { id: string; rotulo: string; sigla: string }[];
  grupos: GrupoPapeis[];
}

const VAZIO: DadosPessoa = { nome: "", email: "", siape: "", setorId: "", cargo: "", campus: "", ativo: true, papeis: [] };

/** Siglas que o SUAP usa para setores que aqui têm outro nome. */
const SETOR_NO_PORTAL: Record<string, string> = { GA: "GEAD" };

/** Setor do SUAP vem com o câmpus junto (ex.: "SEN-GA"): vale se uma das partes for a sigla. */
function setorLocal(setor: string | null, setores: Props["setores"]): string {
  const partes = (setor ?? "")
    .toUpperCase()
    .split(/[^\p{L}\d]+/u)
    .map((p) => SETOR_NO_PORTAL[p] ?? p);
  return setores.find((s) => partes.includes(s.sigla.toUpperCase()))?.id ?? "";
}

export function CadastroPessoa({ suap, trazido, setores, grupos }: Props) {
  const [campus, setCampus] = useState(trazido ?? suap.campus ?? (suap.ligado ? "padrao" : ""));
  const [resultado, setResultado] = useState<ResultadoBusca | null>(null);
  const [falhou, setFalhou] = useState(false);
  const [escolhida, setEscolhida] = useState<PessoaEncontrada | null>(null);
  const [buscando, iniciar] = useTransition();
  const texto = useRef<HTMLInputElement>(null);
  const titulo = useRef<HTMLHeadingElement>(null);
  const unidades = resultado?.unidades.length ? resultado.unidades : suap.unidades;

  function buscar(onde: string, atualizar = false) {
    iniciar(async () => {
      setFalhou(false);
      try {
        const r = await buscarNoSuapAcao(onde, texto.current?.value ?? "", atualizar);
        setResultado(r);
        if (r.unidades.length) setCampus(r.campus);
      } catch {
        setFalhou(true);
      }
    });
  }

  const abriu = useRef(false);
  useEffect(() => {
    if (!trazido || abriu.current) return;
    abriu.current = true;
    buscar(trazido);
  });

  function escolher(p: PessoaEncontrada) {
    setEscolhida(p);
    // Leva o foco ao formulário, que vem depois da lista
    requestAnimationFrame(() => titulo.current?.focus());
  }

  const inicial: DadosPessoa = escolhida
    ? {
        ...VAZIO,
        nome: escolhida.nome,
        email: escolhida.email ?? "",
        siape: escolhida.matricula,
        cargo: escolhida.cargo ?? "",
        campus: escolhida.campus,
        // Os setores cadastrados aqui são do câmpus: não vale para quem é de outra unidade
        setorId: /senador canedo/i.test(escolhida.campus) ? setorLocal(escolhida.setor, setores) : "",
      }
    : VAZIO;

  return (
    <>
      <section aria-labelledby="busca-suap" className="mb-8 max-w-2xl rounded-lg cartao p-4">
        <h2 id="busca-suap" className="mb-3 text-lg font-semibold">Buscar no SUAP</h2>
        {!suap.ligado && !suap.unidades.length ? (
          <Aviso tipo="info">
            Ainda não há servidores do SUAP aqui. Com o SUAP aberto no Chrome, clique na extensão “Portal GEAD: servidores do SUAP” e traga a lista do câmpus. Enquanto isso, dá para preencher o cadastro abaixo à mão.
          </Aviso>
        ) : (
          <>
            <form
              role="search"
              onSubmit={(e: FormEvent) => {
                e.preventDefault();
                buscar(campus);
              }}
              className="flex flex-col gap-4"
            >
              <Selecao
                rotulo="Câmpus ou Reitoria"
                value={campus}
                disabled={buscando}
                onChange={(e) => {
                  setCampus(e.target.value);
                  buscar(e.target.value);
                }}
              >
                {!unidades.length && <option value="padrao">Câmpus Senador Canedo</option>}
                {unidades.map((u) => (
                  <option key={u.sigla} value={u.sigla}>{u.nome}</option>
                ))}
                {unidades.length > 0 && <option value="">{suap.ligado ? "Todos os câmpus e Reitoria" : "Todas as listas já trazidas"}</option>}
              </Selecao>
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <label htmlFor="suap-texto" className="text-[0.9375rem] font-medium">Nome ou matrícula SIAPE</label>
                  <input id="suap-texto" ref={texto} autoComplete="off" className="mt-1 min-h-11 w-full rounded-md controle px-3 text-base" />
                </div>
                <Botao type="submit" disabled={buscando}>
                  <Search aria-hidden className="size-5" /> {buscando ? "Buscando…" : "Buscar"}
                </Botao>
              </div>
            </form>

            <div aria-live="polite" className="mt-4 flex flex-col gap-3">
              {falhou && <Aviso tipo="erro">Não foi possível buscar agora. Tente de novo.</Aviso>}
              {resultado?.erro && <Aviso tipo={resultado.pessoas.length ? "alerta" : "erro"}>{resultado.erro}{resultado.pessoas.length > 0 && " Mostrando a última lista guardada."}</Aviso>}
              {resultado && !(resultado.erro && !resultado.pessoas.length) && (
                <p className="text-sm text-texto-suave">
                  {resultado.total === 0
                    ? "Ninguém encontrado. Confira o nome ou escolha outro câmpus."
                    : resultado.total > resultado.pessoas.length
                      ? `Mostrando ${resultado.pessoas.length} de ${resultado.total}. Digite o nome para achar mais rápido.`
                      : `${resultado.total} ${resultado.total === 1 ? "servidor encontrado" : "servidores encontrados"}.`}
                </p>
              )}
            </div>

            {resultado && resultado.pessoas.length > 0 && (
              <ul aria-label="Servidores encontrados" className="mt-2 max-h-96 divide-y divide-borda overflow-y-auto rounded-md border border-borda" tabIndex={0}>
                {resultado.pessoas.map((p) => (
                  <li key={p.matricula} className="flex items-center justify-between gap-3 px-3 py-2">
                    <div>
                      <p className="font-semibold">{p.nome}</p>
                      <p className="text-sm text-texto-suave">{[`SIAPE ${p.matricula}`, p.cargo, p.setor, p.campus].filter(Boolean).join(" · ")}</p>
                    </div>
                    {p.servidorId ? (
                      <Link href={`/painel/admin/pessoas/${p.servidorId}`} className="shrink-0 text-sm font-semibold" aria-label={`Já cadastrado: abrir ${p.nome}`}>Já cadastrado</Link>
                    ) : (
                      <Botao variante="secundario" onClick={() => escolher(p)} aria-label={`Usar ${p.nome}`} className="shrink-0">Usar</Botao>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {!suap.ligado && (
              <p className="mt-3 text-sm text-texto-suave">
                {resultado?.atualizadoEm && `Lista trazida em ${formatarDataHora(new Date(resultado.atualizadoEm))}. `}
                Para atualizar, ou incluir outro câmpus ou a Reitoria, use a extensão do Chrome com o SUAP aberto.
              </p>
            )}
            {resultado?.atualizadoEm && suap.ligado && (
              <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-texto-suave">
                <span>Lista do SUAP de {formatarDataHora(new Date(resultado.atualizadoEm))}.</span>
                <Botao variante="fantasma" disabled={buscando} onClick={() => buscar(campus, true)}>
                  <RefreshCw aria-hidden className="size-4" /> Atualizar lista
                </Botao>
              </div>
            )}
          </>
        )}
      </section>

      <h2 ref={titulo} tabIndex={-1} className="mb-1 text-lg font-semibold">Dados do cadastro</h2>
      <p className="mb-4 max-w-2xl text-sm text-texto-suave">
        {escolhida ? `Dados de ${escolhida.nome} trazidos do SUAP. Confira${escolhida.email ? "" : ", informe o e-mail"} e salve.` : "Escolha alguém na busca ou preencha à mão."}
      </p>
      <FormularioPessoa key={escolhida?.matricula ?? "manual"} inicial={inicial} setores={setores} grupos={grupos} />
    </>
  );
}
