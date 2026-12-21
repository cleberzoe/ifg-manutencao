"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { upload } from "@vercel/blob/client";
import { Botao } from "@/ui/components/botao";
import { Aviso } from "@/ui/components/aviso";
import { lerArquivoAcao, lerXmlAcao, type RetornoLeitura } from "../../acoes-fiscalizacao";

const CHAVE_AVISO = "ifg-aviso-ia-notas";
const base = (n: string) => n.replace(/\.[^.]+$/, "").toLowerCase();
const ehXml = (f: File) => /\.xml$/i.test(f.name) || f.type.includes("xml");
const mb = (n: number) => `${Math.round(n / 1024 / 1024)} MB`;

interface Resultado extends RetornoLeitura {
  nome: string;
}

/**
 * Envio de uma ou várias notas de uma vez. XML é lido no servidor, sem IA (o PDF de mesmo nome
 * vai junto). PDF e foto vão um por vez: com IA, viram nota "a conferir"; sem IA, abrem a tela
 * para digitar ao lado do documento. Com o Vercel Blob, o arquivo vai direto do navegador.
 */
export function EnvioNotas({ fiscalizacaoId, ia, envioDireto, limite }: { fiscalizacaoId: string; ia: boolean; envioDireto: boolean; limite: number }) {
  const router = useRouter();
  const id = useId();
  const entrada = useRef<HTMLInputElement>(null);
  const [progresso, setProgresso] = useState("");
  const [resultados, setResultados] = useState<Resultado[]>([]);
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [mostrarAviso, setMostrarAviso] = useState(false);
  useEffect(() => {
    if (ia && !localStorage.getItem(CHAVE_AVISO)) setMostrarAviso(true);
  }, [ia]);

  async function anexar(fd: FormData, f: File) {
    if (envioDireto) {
      const mes = new Date().toISOString().slice(0, 7);
      const nome = f.name.replace(/[^\w.-]+/g, "-").slice(-80) || "nota";
      const b = await upload(`contratos/notas/${mes}/${nome}`, f, {
        access: "private",
        handleUploadUrl: "/api/contratos/notas/envio",
        clientPayload: fiscalizacaoId,
      });
      fd.set("arquivoChave", b.pathname);
      fd.set("arquivoNome", f.name);
    } else {
      if (f.size > limite) throw new Error(`${f.name} passa de ${mb(limite)}. Envie um PDF menor (por exemplo, só as páginas da nota).`);
      fd.set("arquivo", f);
    }
  }

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const arquivos = Array.from(entrada.current?.files ?? []);
    if (!arquivos.length) {
      setErro("Escolha pelo menos um arquivo.");
      entrada.current?.focus();
      return;
    }
    setErro("");
    setEnviando(true);
    const xmls = arquivos.filter(ehXml);
    const pares = new Map(xmls.map((x) => [base(x.name), arquivos.find((o) => !ehXml(o) && base(o.name) === base(x.name)) ?? null]));
    const soltos = arquivos.filter((o) => !ehXml(o) && ![...pares.values()].includes(o));
    const tarefas = [
      ...xmls.map((x) => ({
        nome: x.name,
        xml: x,
        doc: pares.get(base(x.name)) ?? null,
      })),
      ...soltos.map((d) => ({ nome: d.name, xml: null, doc: d })),
    ];
    const feitos: Resultado[] = [];
    for (const [i, t] of tarefas.entries()) {
      setProgresso(`${t.xml ? "Lendo" : ia ? "Lendo com IA" : "Enviando"} ${i + 1} de ${tarefas.length}: ${t.nome}…`);
      try {
        const fd = new FormData();
        fd.set("fiscalizacaoId", fiscalizacaoId);
        if (t.doc) await anexar(fd, t.doc);
        let r: RetornoLeitura;
        if (t.xml) {
          fd.set("xml", t.xml);
          r = await lerXmlAcao(fd);
        } else r = await lerArquivoAcao(fd);
        feitos.push({ nome: t.nome, ...r });
      } catch (err) {
        feitos.push({
          nome: t.nome,
          erro: err instanceof Error && err.message ? err.message : "Não consegui enviar este arquivo.",
        });
      }
      setResultados([...feitos]);
    }
    setEnviando(false);
    setProgresso(`${feitos.filter((r) => !r.erro).length} de ${tarefas.length} ${tarefas.length === 1 ? "arquivo recebido" : "arquivos recebidos"}.`);
    if (entrada.current) entrada.current.value = "";
    const unico = feitos[0];
    if (feitos.length === 1 && unico?.destino && !unico.erro) {
      router.push(unico.aviso ? `${unico.destino}&aviso=${encodeURIComponent(unico.aviso)}` : unico.destino);
      return;
    }
    router.refresh();
  }

  return (
    <form onSubmit={enviar} className="flex flex-col gap-4" noValidate>
      {mostrarAviso && (
        <Aviso tipo="info" titulo="Como a IA lê as notas">
          <p>
            PDFs e fotos de notas são enviados à Anthropic (Claude) só para transcrever os campos. O arquivo não é usado para treinar modelos, e o sistema
            guarda apenas o consumo, sem a resposta. Envie só a nota: folhas de pagamento e documentos com CPF e salário de terceirizados não devem ir para a
            leitura automática. Todos os valores são conferidos e calculados pelo sistema, e quem confirma é o fiscal.
          </p>
          <button
            type="button"
            className="mt-2 min-h-11 rounded-md px-2 font-medium underline"
            onClick={() => {
              localStorage.setItem(CHAVE_AVISO, "1");
              setMostrarAviso(false);
            }}
          >
            Entendi
          </button>
        </Aviso>
      )}
      <input type="hidden" name="fiscalizacaoId" value={fiscalizacaoId} />
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-arq`} className="text-[0.9375rem] font-medium">
          Arquivos das notas
        </label>
        <p id={`${id}-ajuda`} className="text-sm text-texto-suave">
          XML de NF-e ou NFS-e (lido sem IA), PDF ou foto. Pode escolher vários de uma vez; o PDF com o mesmo nome do XML vai junto.{" "}
          {ia ? "PDFs e fotos são lidos pela IA e ficam para você conferir." : "PDFs e fotos abrem ao lado do formulário para você digitar."} Até{" "}
          {mb(envioDireto ? 20 * 1024 * 1024 : limite)} por arquivo.
        </p>
        <input
          ref={entrada}
          id={`${id}-arq`}
          type="file"
          multiple
          accept=".xml,application/xml,text/xml,application/pdf,image/jpeg,image/png,image/webp"
          aria-describedby={`${id}-ajuda${erro ? ` ${id}-erro` : ""}`}
          aria-invalid={erro ? true : undefined}
          className="min-h-11 w-full rounded-md border border-borda-controle bg-superficie px-3 py-1.5 text-base"
        />
        {erro && (
          <p id={`${id}-erro`} className="text-sm font-medium text-perigo">
            {erro}
          </p>
        )}
      </div>
      <div>
        <Botao type="submit" disabled={enviando}>
          {enviando ? "Enviando…" : "Enviar notas"}
        </Botao>
      </div>
      <p role="status" aria-live="polite" className="text-sm">
        {progresso}
      </p>
      {resultados.length > 0 && (
        <ul className="flex flex-col gap-2 text-sm">
          {resultados.map((r, i) => (
            <li key={i} className="rounded-lg border border-borda p-3">
              <span className="font-medium">{r.nome}: </span>
              {r.erro ? (
                <span className="text-perigo">{r.erro}</span>
              ) : r.destino?.includes("/nova?") ? (
                <>
                  {r.aviso && <span>{r.aviso} </span>}
                  <Link href={r.destino}>Digitar os dados desta nota</Link>
                </>
              ) : (
                <Link href={r.destino!}>Conferir a nota</Link>
              )}
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}
