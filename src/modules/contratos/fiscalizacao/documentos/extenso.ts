/** Números e datas por extenso, em português do Brasil, para os termos. */

const UNIDADES = ["", "um", "dois", "três", "quatro", "cinco", "seis", "sete", "oito", "nove", "dez", "onze", "doze", "treze", "catorze", "quinze", "dezesseis", "dezessete", "dezoito", "dezenove"];
const DEZENAS = ["", "", "vinte", "trinta", "quarenta", "cinquenta", "sessenta", "setenta", "oitenta", "noventa"];
const CENTENAS = ["", "cento", "duzentos", "trezentos", "quatrocentos", "quinhentos", "seiscentos", "setecentos", "oitocentos", "novecentos"];

/** 0 a 999 por extenso. */
function ate999(n: number): string {
  if (n === 0) return "";
  if (n === 100) return "cem";
  const c = Math.floor(n / 100);
  const r = n % 100;
  const partes: string[] = [];
  if (c) partes.push(CENTENAS[c]!);
  if (r) partes.push(r < 20 ? UNIDADES[r]! : [DEZENAS[Math.floor(r / 10)], UNIDADES[r % 10]].filter(Boolean).join(" e "));
  return partes.join(" e ");
}

const ESCALAS: [string, string][] = [
  ["", ""],
  ["mil", "mil"],
  ["milhão", "milhões"],
  ["bilhão", "bilhões"],
];

/** Inteiro por extenso ("mil duzentos e trinta e quatro"). */
export function inteiroPorExtenso(n: number): string {
  if (!Number.isSafeInteger(n) || n < 0) throw new Error("número inválido");
  if (n === 0) return "zero";
  const grupos: number[] = [];
  for (let x = n; x > 0; x = Math.floor(x / 1000)) grupos.push(x % 1000);
  const partes: { texto: string; valor: number }[] = [];
  for (let i = grupos.length - 1; i >= 0; i--) {
    const g = grupos[i]!;
    if (!g) continue;
    const [sing, plur] = ESCALAS[i]!;
    const texto = i === 1 && g === 1 ? "mil" : [ate999(g), g === 1 ? sing : plur].filter(Boolean).join(" ");
    partes.push({ texto, valor: g });
  }
  // "e" antes do último grupo quando ele é menor que 100 ou centena redonda ("mil e cem", "mil e cinco")
  return partes
    .map((p, i) => (i > 0 && i === partes.length - 1 && (p.valor < 100 || p.valor % 100 === 0) ? `e ${p.texto}` : p.texto))
    .join(" ")
    .replace(/ e e /g, " e ");
}

/** 1234567 centavos → "doze mil trezentos e quarenta e cinco reais e sessenta e sete centavos". */
export function reaisPorExtenso(centavos: number): string {
  const reais = Math.floor(centavos / 100);
  const cent = centavos % 100;
  const partes: string[] = [];
  if (reais) {
    const t = inteiroPorExtenso(reais);
    const de = reais % 1_000_000 === 0 ? " de" : ""; // "um milhão de reais"
    partes.push(`${t}${de} ${reais === 1 ? "real" : "reais"}`);
  }
  if (cent) partes.push(`${inteiroPorExtenso(cent)} ${cent === 1 ? "centavo" : "centavos"}`);
  return partes.length ? partes.join(" e ") : "zero real";
}

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

/** Date (meia-noite UTC) → "21 de dezembro de 2026". */
export function dataPorExtenso(d: Date): string {
  const dia = d.getUTCDate();
  return `${dia === 1 ? "1º" : dia} de ${MESES[d.getUTCMonth()]} de ${d.getUTCFullYear()}`;
}
