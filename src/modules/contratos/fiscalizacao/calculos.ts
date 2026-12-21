/**
 * Cálculos da fiscalização. Tudo em centavos inteiros: nenhum valor calculado vem da IA.
 */

/** "3,5" ou "3.5" → 35000 (percentual × 10.000), sem passar por ponto flutuante. */
export function percentualEscalado(p: string): number {
  const t = p.trim().replace("%", "").replace(",", ".");
  const m = /^(\d+)(?:\.(\d{1,4}))?$/.exec(t);
  if (!m) throw new Error(`Percentual inválido: ${p}`);
  return Number(m[1]) * 10_000 + Number((m[2] ?? "").padEnd(4, "0"));
}

/** Divide arredondando a metade para cima (12.345,67 × 3,5% = 432,09845 → 432,10). */
function dividirArredondando(a: bigint, b: bigint): number {
  return Number((a * 2n + b) / (2n * b));
}

export function glosaPercentual(baseCentavos: number, percentual: string): number {
  return dividirArredondando(BigInt(baseCentavos) * BigInt(percentualEscalado(percentual)), 1_000_000n);
}

export interface EntradaGlosa {
  modo: "VALOR" | "PERCENTUAL";
  valorInformado?: number | null;
  percentual?: string | null;
}

/** Valor da glosa em centavos, sobre a nota ou sobre o item (base). */
export function valorDaGlosa(g: EntradaGlosa, baseCentavos: number): number {
  const v = g.modo === "VALOR" ? (g.valorInformado ?? 0) : glosaPercentual(baseCentavos, g.percentual ?? "0");
  if (v < 0) throw new Error("A glosa não pode ser negativa.");
  if (v > baseCentavos) throw new Error("A glosa não pode passar do valor glosado.");
  return v;
}

export interface Totais {
  bruto: number;
  juros: number;
  multa: number;
  glosa: number;
  liquido: number;
  retencoes: number;
}

/** Valor líquido como o Contratos.gov.br calcula: faturado + juros + multa − glosa. */
export function totaisDaNota(n: { valorBruto: number; juros: number; multa: number; glosas: { valor: number }[]; retencoes?: { valor: number }[] }): Totais {
  const glosa = n.glosas.reduce((s, g) => s + g.valor, 0);
  return {
    bruto: n.valorBruto,
    juros: n.juros,
    multa: n.multa,
    glosa,
    liquido: n.valorBruto + n.juros + n.multa - glosa,
    retencoes: (n.retencoes ?? []).reduce((s, r) => s + r.valor, 0),
  };
}

/** "R$ 12.345,67" ou "12.345,67" → 1234567. null se inválido. */
export function centavosDeTexto(s: string | null | undefined): number | null {
  if (s === null || s === undefined) return null;
  let t = s.replace(/[R$\s]/g, "");
  if (!t) return null;
  if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
  const m = /^(\d+)(?:\.(\d{1,2}))?$/.exec(t);
  if (!m) return null;
  return Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0"));
}

/** Decimal ou texto "1234.5678" × quantidade → centavos (para conferir item × quantidade). */
export function multiplicarCentavos(quantidade: string, valorUnitario: string): number {
  const esc = (x: string) => {
    const [i, f = ""] = x.split(".");
    return BigInt(i + f.padEnd(4, "0").slice(0, 4));
  };
  // (q × 10⁴) × (v × 10⁴) / 10⁶ = centavos
  return dividirArredondando(esc(quantidade) * esc(valorUnitario), 1_000_000n);
}

const fmt = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** 1234567 → "12.345,67" (formato aceito pelo Contratos.gov.br: vírgula decimal, sem R$). */
export const formatarCentavos = (c: number) => fmt.format(c / 100);
export const formatarReais = (c: number) => `R$ ${formatarCentavos(c)}`;
