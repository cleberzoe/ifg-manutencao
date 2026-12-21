/**
 * Sugestão de item do contrato para cada item da nota, por valor unitário e descrição.
 * É só sugestão: o fiscal confere e troca na tela da nota.
 */

export interface ItemContratoSugestao {
  id: string;
  descricao: string;
  /** Valor unitário com ponto decimal, como vem do banco ("26104.3300"). */
  valorUnitario: string;
}

const PALAVRAS_VAZIAS = new Set(["de", "da", "do", "das", "dos", "e", "a", "o", "em", "para", "com", "por", "no", "na", "ao", "the"]);

function palavras(s: string): Set<string> {
  return new Set(
    s
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((p) => p.length > 1 && !PALAVRAS_VAZIAS.has(p)),
  );
}

/**
 * Semelhança entre as palavras das duas descrições (0 a 1). Com duas ou mais palavras em comum,
 * mede quanto da descrição mais curta está na outra (notas costumam abreviar o item).
 */
export function semelhanca(a: string, b: string): number {
  const x = palavras(a);
  const y = palavras(b);
  if (!x.size || !y.size) return 0;
  let comum = 0;
  for (const p of x) if (y.has(p)) comum++;
  return comum >= 2 ? comum / Math.min(x.size, y.size) : comum / (x.size + y.size - comum);
}

const centavosDe = (v: string) => Math.round(Number(v) * 100);

/**
 * Melhor item do contrato para um item da nota, ou null se nada for convincente.
 * Valor unitário igual (até 1 centavo) pesa mais que a descrição.
 */
export function sugerirItemContrato(item: { descricao: string; valorUnitario: string }, itens: ItemContratoSugestao[]): string | null {
  let melhor: { id: string; nota: number } | null = null;
  const vu = centavosDe(item.valorUnitario);
  for (const c of itens) {
    const mesmoValor = Math.abs(centavosDe(c.valorUnitario) - vu) <= 1;
    const nota = (mesmoValor ? 0.6 : 0) + semelhanca(item.descricao, c.descricao);
    if (nota >= 0.5 && (!melhor || nota > melhor.nota)) melhor = { id: c.id, nota };
  }
  return melhor?.id ?? null;
}
