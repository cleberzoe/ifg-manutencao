import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import QRCode from "qrcode";

/**
 * Placas com QR code para fixar nos locais (PDF, A4, A5 ou A6).
 * Usa Open Sans (fonte da marca) e as cores oficiais do IF.
 */
export type TamanhoPlaca = "A4" | "A5" | "A6";
export const TAMANHOS_PLACA: TamanhoPlaca[] = ["A6", "A5", "A4"];
export const DESCRICAO_TAMANHO: Record<TamanhoPlaca, string> = { A6: "10,5 × 14,8 cm", A5: "14,8 × 21 cm", A4: "21 × 29,7 cm" };

const MM = 72 / 25.4;
const TAMANHOS: Record<TamanhoPlaca, [number, number]> = { A4: [210 * MM, 297 * MM], A5: [148 * MM, 210 * MM], A6: [105 * MM, 148 * MM] };
const VERDE = rgb(47 / 255, 158 / 255, 65 / 255);
const PRETO = rgb(0, 0, 0);
const CINZA = rgb(0.33, 0.36, 0.34);

export interface Placa {
  titulo: string; // nome do local, ou "Câmpus Senador Canedo" para o genérico
  subtitulo?: string; // caminho (Bloco › Pavimento)
  codigo?: string;
  url: string; // endereço do QR code
  urlEscrita: string; // endereço curto escrito por extenso
}

export async function fonte(doc: PDFDocument, arquivo: string) {
  return doc.embedFont(await readFile(join(process.cwd(), "src/ui/fonts/ttf", arquivo)), { subset: true });
}

/** Quebra o texto em linhas que caibam na largura. */
export function linhas(texto: string, f: PDFFont, tamanho: number, largura: number): string[] {
  const palavras = texto.split(/\s+/);
  const r: string[] = [];
  let atual = "";
  for (const p of palavras) {
    const teste = atual ? `${atual} ${p}` : p;
    if (f.widthOfTextAtSize(teste, tamanho) <= largura) atual = teste;
    else {
      if (atual) r.push(atual);
      atual = p;
    }
  }
  if (atual) r.push(atual);
  return r;
}

function centralizado(pg: PDFPage, texto: string, f: PDFFont, tamanho: number, y: number, cor = PRETO) {
  const w = f.widthOfTextAtSize(texto, tamanho);
  pg.drawText(texto, { x: (pg.getWidth() - w) / 2, y, size: tamanho, font: f, color: cor });
}

export async function gerarPlacasPdf(placas: Placa[], tamanho: TamanhoPlaca = "A6"): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  doc.setTitle("Placas QR code – Gerência de Administração IFG Senador Canedo");
  doc.setLanguage("pt-BR");
  const [regular, semi, negrito] = await Promise.all([
    fonte(doc, "OpenSans_400Regular.ttf"),
    fonte(doc, "OpenSans_600SemiBold.ttf"),
    fonte(doc, "OpenSans_700Bold.ttf"),
  ]);
  const caminhoMarca = join(process.cwd(), "public/marca/ifg-senador-canedo-horizontal.png");
  const marca = existsSync(caminhoMarca) ? await doc.embedPng(await readFile(caminhoMarca)) : null;

  const [W, H] = TAMANHOS[tamanho];
  const k = W / (105 * MM); // escala relativa ao A6
  const margem = 8 * MM * k;

  for (const p of placas) {
    const pg = doc.addPage([W, H]);
    // Faixa verde no topo
    pg.drawRectangle({ x: 0, y: H - 4 * MM * k, width: W, height: 4 * MM * k, color: VERDE });

    // Marca (arquivo oficial se existir; senão, assinatura em texto)
    let y = H - 4 * MM * k - margem;
    if (marca) {
      const h = 14 * MM * k;
      const w = (marca.width / marca.height) * h;
      pg.drawImage(marca, { x: margem, y: y - h, width: w, height: h });
      y -= h + 4 * MM * k;
    } else {
      pg.drawRectangle({ x: margem, y: y - 11 * MM * k, width: 1.4 * MM * k, height: 11 * MM * k, color: VERDE });
      pg.drawText("INSTITUTO FEDERAL", { x: margem + 3.5 * MM * k, y: y - 4 * MM * k, size: 9 * k, font: negrito, color: VERDE });
      pg.drawText("Goiás", { x: margem + 3.5 * MM * k, y: y - 7.5 * MM * k, size: 7.5 * k, font: semi, color: PRETO });
      pg.drawText("Câmpus Senador Canedo", { x: margem + 3.5 * MM * k, y: y - 10.8 * MM * k, size: 7 * k, font: regular, color: PRETO });
      y -= 11 * MM * k + 6 * MM * k;
    }

    // Chamada
    const largura = W - 2 * margem;
    for (const l of linhas("Viu algum problema aqui?", negrito, 17 * k, largura)) {
      centralizado(pg, l, negrito, 17 * k, y - 17 * k);
      y -= 20 * k;
    }
    for (const l of linhas("Aponte a câmera e avise a Gerência de Administração.", regular, 9.5 * k, largura)) {
      centralizado(pg, l, regular, 9.5 * k, y - 11 * k, CINZA);
      y -= 12.5 * k;
    }
    y -= 3 * MM * k;

    // QR code (vetorial)
    const qr = QRCode.create(p.url, { errorCorrectionLevel: "M" });
    const n = qr.modules.size;
    const lado = Math.min(largura * 0.78, y - 34 * MM * k);
    const modulo = lado / (n + 2); // zona de silêncio de 1 módulo
    const x0 = (W - lado) / 2;
    const y0 = y - lado;
    for (let r = 0; r < n; r++)
      for (let c = 0; c < n; c++)
        if (qr.modules.get(r, c)) pg.drawRectangle({ x: x0 + (c + 1) * modulo, y: y0 + lado - (r + 2) * modulo, width: modulo + 0.05, height: modulo + 0.05, color: PRETO });
    y = y0 - 5 * MM * k;

    // Local
    for (const l of linhas(p.titulo, negrito, 13 * k, largura).slice(0, 2)) {
      centralizado(pg, l, negrito, 13 * k, y - 13 * k);
      y -= 16 * k;
    }
    if (p.subtitulo) {
      centralizado(pg, p.subtitulo, regular, 8 * k, y - 9 * k, CINZA);
      y -= 11 * k;
    }
    if (p.codigo) centralizado(pg, p.codigo, semi, 8 * k, y - 9 * k, CINZA);

    // Link escrito para quem não consegue ler QR code
    const rodape = margem;
    centralizado(pg, "Sem câmera? Acesse:", regular, 7.5 * k, rodape + 11 * k, CINZA);
    centralizado(pg, p.urlEscrita, semi, 9 * k, rodape, PRETO);
  }
  return doc.save();
}
