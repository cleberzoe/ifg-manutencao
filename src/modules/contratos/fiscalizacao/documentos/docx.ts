import PizZip from "pizzip";
import Docxtemplater from "docxtemplater";
import InspectModule from "docxtemplater/js/inspect-module.js";

/**
 * Funções sobre .docx: marcadores {{campo}}, preenchimento (docxtemplater, preserva tabelas,
 * cabeçalho e rodapé), texto puro para conferências e troca de trechos por marcadores.
 */

export class ErroModelo extends Error {}

const DELIMITADORES = { start: "{{", end: "}}" };

function abrir(buf: Buffer): PizZip {
  try {
    const zip = new PizZip(buf);
    if (!zip.file("word/document.xml")) throw new Error();
    return zip;
  } catch {
    throw new ErroModelo("O arquivo não é um .docx válido. Salve no Word como “Documento do Word (.docx)” e envie de novo.");
  }
}

interface ErroDocxtemplater {
  properties?: { errors?: { properties?: { explanation?: string } }[]; explanation?: string };
}

function explicar(e: unknown): string {
  const p = (e as ErroDocxtemplater).properties;
  const lista = p?.errors?.map((x) => x.properties?.explanation).filter(Boolean) ?? [];
  const texto = lista.length ? lista.slice(0, 3).join("; ") : (p?.explanation ?? (e instanceof Error ? e.message : "erro desconhecido"));
  return `O modelo tem marcadores com erro: ${texto}. Confira se cada {{ tem o seu }} e se cada {{#lista}} tem o seu {{/lista}}.`;
}

function nomesDasTags(tags: Record<string, unknown>, prefixo = ""): string[] {
  const r: string[] = [];
  for (const [k, v] of Object.entries(tags)) {
    const nome = prefixo ? `${prefixo}.${k}` : k;
    r.push(nome);
    if (v && typeof v === "object" && Object.keys(v).length) r.push(...nomesDasTags(v as Record<string, unknown>, nome));
  }
  return r;
}

/** Marcadores do documento (corpo, cabeçalhos e rodapés). Itens de lista vêm como "notas.numero". */
export function marcadoresDoDocx(buf: Buffer): string[] {
  const inspecao = new InspectModule();
  try {
    new Docxtemplater(abrir(buf), { delimiters: DELIMITADORES, paragraphLoop: true, linebreaks: true, modules: [inspecao] });
  } catch (e) {
    if (e instanceof ErroModelo) throw e;
    throw new ErroModelo(explicar(e));
  }
  return [...new Set(nomesDasTags(inspecao.getAllTags()))].sort();
}

/** Preenche o modelo. Marcadores sem valor ficam vazios e são devolvidos em `faltando`. */
export function preencherDocx(buf: Buffer, dados: Record<string, unknown>): { arquivo: Buffer; faltando: string[] } {
  const faltando = new Set<string>();
  let doc: Docxtemplater;
  try {
    doc = new Docxtemplater(abrir(buf), {
      delimiters: DELIMITADORES,
      paragraphLoop: true,
      linebreaks: true,
      nullGetter(part) {
        if (!part.module && part.value) faltando.add(part.value);
        return "";
      },
    });
    doc.render(dados);
  } catch (e) {
    if (e instanceof ErroModelo) throw e;
    throw new ErroModelo(explicar(e));
  }
  return { arquivo: doc.getZip().generate({ type: "nodebuffer", compression: "DEFLATE" }), faltando: [...faltando] };
}

const PARTES_TEXTO = /^word\/(document|header\d*|footer\d*)\.xml$/;

const decodificar = (s: string) =>
  s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
const codificar = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const RE_PARAGRAFO = /<w:p[ >][\s\S]*?<\/w:p>/g;
const RE_TEXTO = /(<w:t(?: [^>]*)?>)([\s\S]*?)(<\/w:t>)/g;

/** Texto de cada parágrafo (corpo, cabeçalhos e rodapés), na ordem. */
export function paragrafosDoDocx(buf: Buffer): string[] {
  const zip = abrir(buf);
  const r: string[] = [];
  for (const nome of Object.keys(zip.files).filter((n) => PARTES_TEXTO.test(n)).sort()) {
    const xml = zip.file(nome)!.asText();
    for (const p of xml.match(RE_PARAGRAFO) ?? []) {
      const t = [...p.matchAll(RE_TEXTO)].map((m) => decodificar(m[2]!)).join("");
      if (t.trim()) r.push(t);
    }
  }
  return r;
}

export const textoDoDocx = (buf: Buffer) => paragrafosDoDocx(buf).join("\n");

export interface Troca {
  trecho: string;
  marcador: string;
}

/**
 * Troca trechos de texto por marcadores, mesmo quando o Word quebrou o trecho em vários pedaços
 * (runs): o marcador entra no primeiro pedaço e o resto do trecho sai dos seguintes. A formatação
 * do primeiro pedaço é a que fica. Devolve o novo arquivo e quantas vezes cada trecho foi trocado.
 */
export function substituirTrechos(buf: Buffer, trocas: Troca[]): { arquivo: Buffer; contagem: Record<string, number> } {
  const zip = abrir(buf);
  const contagem: Record<string, number> = Object.fromEntries(trocas.map((t) => [t.trecho, 0]));
  // Trechos mais longos primeiro, para "R$ 12.345,67" não ser quebrado por "12.345,67"
  const ordem = [...trocas].filter((t) => t.trecho.trim()).sort((a, b) => b.trecho.length - a.trecho.length);
  for (const nome of Object.keys(zip.files).filter((n) => PARTES_TEXTO.test(n))) {
    const xml = zip.file(nome)!.asText();
    const novo = xml.replace(RE_PARAGRAFO, (p) => {
      const pedacos = [...p.matchAll(RE_TEXTO)].map((m) => ({ abre: m[1]!, texto: decodificar(m[2]!), fecha: m[3]!, inteiro: m[0] }));
      if (!pedacos.length) return p;
      for (const t of ordem) {
        // Busca sempre depois do último marcador posto (o marcador pode conter o trecho)
        for (let desde = 0; ; ) {
          const completo = pedacos.map((x) => x.texto).join("");
          const ini = completo.indexOf(t.trecho, desde);
          if (ini < 0) break;
          desde = ini + t.marcador.length + 4;
          const fim = ini + t.trecho.length;
          let pos = 0;
          let colocado = false;
          for (const x of pedacos) {
            const a = pos;
            const b = pos + x.texto.length;
            pos = b;
            if (b <= ini || a >= fim) continue;
            const corteIni = Math.max(ini - a, 0);
            const corteFim = Math.min(fim - a, x.texto.length);
            x.texto = x.texto.slice(0, corteIni) + (colocado ? "" : `{{${t.marcador}}}`) + x.texto.slice(corteFim);
            colocado = true;
          }
          contagem[t.trecho] = (contagem[t.trecho] ?? 0) + 1;
        }
      }
      let i = 0;
      return p.replace(RE_TEXTO, () => {
        const x = pedacos[i++]!;
        const abre = x.abre.includes("xml:space") ? x.abre : x.abre.replace("<w:t", '<w:t xml:space="preserve"');
        return `${abre}${codificar(x.texto)}${x.fecha}`;
      });
    });
    zip.file(nome, novo);
  }
  return { arquivo: zip.generate({ type: "nodebuffer", compression: "DEFLATE" }), contagem };
}

/** HTML do documento (para a revisão na tela e para colar no SUAP). */
export async function htmlDoDocx(buf: Buffer): Promise<string> {
  const mammoth = await import("mammoth");
  const r = await mammoth.convertToHtml({ buffer: buf });
  return r.value;
}
