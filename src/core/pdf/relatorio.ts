import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { fonte, linhas } from "./placas";

/**
 * Relatório genérico em A4 retrato: cabeçalho institucional, blocos de números e tabelas
 * com quebra de página automática. Serve para qualquer módulo.
 */
export type SecaoRelatorio =
  | { tipo: "numeros"; titulo: string; itens: { rotulo: string; valor: string }[] }
  | { tipo: "tabela"; titulo: string; colunas: { titulo: string; largura: number; direita?: boolean }[]; linhas: string[][]; vazio?: string };

export interface Relatorio {
  titulo: string;
  subtitulo: string[];
  secoes: SecaoRelatorio[];
  rodape: string;
}

const MM = 72 / 25.4;
const W = 210 * MM;
const H = 297 * MM;
const M = 16 * MM;
const VERDE = rgb(47 / 255, 158 / 255, 65 / 255);
const VERDE_ESCURO = rgb(31 / 255, 108 / 255, 47 / 255);
const PRETO = rgb(0, 0, 0);
const CINZA = rgb(0.33, 0.36, 0.34);
const LINHA = rgb(0.85, 0.87, 0.86);

export async function gerarRelatorioPdf(r: Relatorio): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  doc.setTitle(r.titulo);
  doc.setAuthor("Gerência de Administração – IFG Câmpus Senador Canedo");
  doc.setLanguage("pt-BR");
  const [reg, semi, neg] = await Promise.all([fonte(doc, "OpenSans_400Regular.ttf"), fonte(doc, "OpenSans_600SemiBold.ttf"), fonte(doc, "OpenSans_700Bold.ttf")]);
  const larguraUtil = W - 2 * M;

  let pg!: PDFPage;
  let y = 0;
  const paginas: PDFPage[] = [];
  const novaPagina = () => {
    pg = doc.addPage([W, H]);
    paginas.push(pg);
    pg.drawRectangle({ x: 0, y: H - 3 * MM, width: W, height: 3 * MM, color: VERDE });
    pg.drawText("INSTITUTO FEDERAL DE GOIÁS · Câmpus Senador Canedo · Gerência de Administração", { x: M, y: H - 10 * MM, size: 7.5, font: semi, color: VERDE_ESCURO });
    y = H - 16 * MM;
  };
  const espaco = (h: number) => {
    if (y - h < M + 8 * MM) novaPagina();
  };
  const texto = (t: string, f: PDFFont, tam: number, cor = PRETO, x = M, larg = larguraUtil) => {
    for (const l of linhas(t, f, tam, larg)) {
      espaco(tam * 1.4);
      pg.drawText(l, { x, y: y - tam, size: tam, font: f, color: cor });
      y -= tam * 1.4;
    }
  };

  novaPagina();
  texto(r.titulo, neg, 18);
  y -= 2;
  for (const s of r.subtitulo) texto(s, reg, 9.5, CINZA);
  y -= 6 * MM;

  for (const s of r.secoes) {
    espaco(30 * MM);
    texto(s.titulo, neg, 12.5);
    y -= 2 * MM;
    if (s.tipo === "numeros") {
      const porLinha = 4;
      const larg = (larguraUtil - (porLinha - 1) * 3 * MM) / porLinha;
      const alt = 20 * MM;
      for (let i = 0; i < s.itens.length; i += porLinha) {
        espaco(alt + 3 * MM);
        s.itens.slice(i, i + porLinha).forEach((it, j) => {
          const x = M + j * (larg + 3 * MM);
          pg.drawRectangle({ x, y: y - alt, width: larg, height: alt, borderColor: LINHA, borderWidth: 0.8 });
          const rot = linhas(it.rotulo, reg, 7.5, larg - 6 * MM).slice(0, 2);
          rot.forEach((l, k) => pg.drawText(l, { x: x + 3 * MM, y: y - 5 * MM - k * 9, size: 7.5, font: reg, color: CINZA }));
          pg.drawText(it.valor, { x: x + 3 * MM, y: y - alt + 4 * MM, size: 15, font: neg, color: PRETO });
        });
        y -= alt + 3 * MM;
      }
    } else {
      const total = s.colunas.reduce((a, c) => a + c.largura, 0);
      const xs: number[] = [];
      let acc = M;
      const larguras = s.colunas.map((c) => (c.largura / total) * larguraUtil);
      for (const l of larguras) {
        xs.push(acc);
        acc += l;
      }
      const tam = 8;
      const cabecalho = () => {
        espaco(16);
        s.colunas.forEach((c, i) => {
          const w = semi.widthOfTextAtSize(c.titulo, tam);
          pg.drawText(c.titulo, { x: c.direita ? xs[i]! + larguras[i]! - w - 2 : xs[i]! + 2, y: y - tam, size: tam, font: semi, color: PRETO });
        });
        y -= tam + 4;
        pg.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.8, color: PRETO });
        y -= 3;
      };
      cabecalho();
      if (!s.linhas.length) texto(s.vazio ?? "Nenhum registro.", reg, 9, CINZA);
      for (const linha of s.linhas) {
        const quebras = linha.map((v, i) => linhas(v || "–", reg, tam, larguras[i]! - 4).slice(0, 3));
        const alt = Math.max(...quebras.map((q) => q.length)) * (tam * 1.3) + 4;
        if (y - alt < M + 8 * MM) {
          novaPagina();
          cabecalho();
        }
        quebras.forEach((q, i) =>
          q.forEach((l, k) => {
            const w = reg.widthOfTextAtSize(l, tam);
            pg.drawText(l, { x: s.colunas[i]!.direita ? xs[i]! + larguras[i]! - w - 2 : xs[i]! + 2, y: y - tam - k * tam * 1.3, size: tam, font: reg, color: PRETO });
          }),
        );
        y -= alt;
        pg.drawLine({ start: { x: M, y: y + 1 }, end: { x: W - M, y: y + 1 }, thickness: 0.4, color: LINHA });
      }
    }
    y -= 7 * MM;
  }

  paginas.forEach((p, i) => {
    p.drawText(r.rodape, { x: M, y: M - 4 * MM, size: 7, font: reg, color: CINZA });
    const n = `Página ${i + 1} de ${paginas.length}`;
    p.drawText(n, { x: W - M - reg.widthOfTextAtSize(n, 7), y: M - 4 * MM, size: 7, font: reg, color: CINZA });
  });
  return doc.save();
}
