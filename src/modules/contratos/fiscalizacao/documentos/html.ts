import { htmlDoDocx } from "./docx";

const escapar = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * HTML do documento para a tela, a impressão e a cópia para o SUAP.
 * Tira links que não sejam http(s) e destaca os textos sugeridos pela IA.
 */
export async function htmlDoDocumento(docx: Buffer, destacar: string[] = []) {
  let html = (await htmlDoDocx(docx)).replace(/<a\s+href="(?!https?:|#)[^"]*"/gi, "<a").replace(/\son\w+="[^"]*"/gi, "");
  for (const t of destacar) {
    // Cada parágrafo do texto aparece num <p> próprio
    for (const linha of t.split(/\n+/).map((x) => x.trim()).filter((x) => x.length > 3)) {
      const e = escapar(linha);
      const i = html.indexOf(e);
      if (i >= 0) html = `${html.slice(0, i)}<mark data-ia="1">${e}</mark>${html.slice(i + e.length)}`;
    }
  }
  return html;
}

export const semDestaque = (html: string) => html.replace(/<mark data-ia="1">([\s\S]*?)<\/mark>/g, "$1");

export const textoDoHtml = (html: string) =>
  html
    .replace(/<\/(p|h\d|li|tr)>/g, "\n")
    .replace(/<\/t[dh]>/g, "\t")
    .replace(/<[^>]+>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

/** Estilo do documento na tela e na impressão (A4, fonte do Word). */
export const CSS_DOCUMENTO = `
.documento { font-family: "Times New Roman", Times, serif; font-size: 12pt; line-height: 1.5; color: #000; background: #fff; }
.documento h1, .documento h2, .documento h3 { font-weight: bold; text-align: center; margin: 0.8em 0 0.4em; }
.documento h1 { font-size: 14pt; } .documento h2 { font-size: 13pt; } .documento h3 { font-size: 12pt; }
.documento p { margin: 0 0 0.6em; text-align: justify; }
.documento table { border-collapse: collapse; width: 100%; margin: 0.6em 0; }
.documento td, .documento th { border: 1px solid #000; padding: 4px 6px; vertical-align: top; text-align: left; }
.documento td p, .documento th p { text-align: left; margin: 0; }
.documento mark[data-ia] { background: #dbeafe; outline: 1px dashed #1d4ed8; color: inherit; }
`;
